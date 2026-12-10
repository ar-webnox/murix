import type { LinkKind } from "../url";
import type { TrackMeta } from "../types";
import { env } from "./env";
import { ApiError, Budget, fetchRetry } from "./http";
type P = { kind: LinkKind; id: string; url: string };
const NOT_FOUND = "Spotify couldn't find that link. Check that it is correct and public.";
export const spotifyCreds = () => { const id = env("SPOTIFY_CLIENT_ID"), secret = env("SPOTIFY_CLIENT_SECRET"); return id && secret ? { id, secret } : null; };
export const hasSpotifyApi = () => !!spotifyCreds();
let tok: { v: string; exp: number } | null = null;
let authFail: { until: number; err: ApiError } | null = null;
export function resetSpotifyState() { tok = null; authFail = null; }
const json = async (r: Response) => { try { return await r.json(); } catch { return null; } };

/** Client-credentials token (cached). A rejected Client ID/Secret is remembered for 60 s so a bad key can't hammer Spotify. */
async function token(b: Budget): Promise<string> {
  if (tok && tok.exp > Date.now() + 30_000) return tok.v;
  if (authFail && authFail.until > Date.now()) throw authFail.err;
  const c = spotifyCreds()!, auth = Buffer.from(`${c.id}:${c.secret}`).toString("base64");
  const r = await fetchRetry("https://accounts.spotify.com/api/token", { method: "POST", headers: { authorization: `Basic ${auth}`, "content-type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials" }, { timeout: 2500, retries: 1, budget: b });
  if (!r.ok) {
    const code = (await json(r))?.error as string | undefined;
    const err = r.status === 429 ? new ApiError("SPOTIFY_RATE_LIMIT", "Spotify is rate limiting this app.", 502)
      : new ApiError("SPOTIFY_AUTH", code === "invalid_client" ? "Spotify rejected the Client ID / Client Secret (invalid_client). Re-copy both from the Spotify dashboard." : `Spotify rejected the credentials (HTTP ${r.status}${code ? `, ${code}` : ""}).`, 502);
    if (r.status < 500 && r.status !== 429) authFail = { until: Date.now() + 60_000, err };
    throw err;
  }
  const j = await json(r);
  if (!j?.access_token) throw new ApiError("SPOTIFY_AUTH", "Spotify returned no access token.", 502);
  tok = { v: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return tok.v;
}
/** GET /v1/tracks/{id}: the single-track endpoint Spotify kept as the replacement for the removed batch endpoint (Feb 2026 migration guide). */
async function apiTrack(p: P, b: Budget, retried = false): Promise<TrackMeta> {
  const r = await fetchRetry(`https://api.spotify.com/v1/tracks/${p.id}`, { headers: { authorization: `Bearer ${await token(b)}` } }, { timeout: 2500, retries: 1, budget: b });
  if (r.status === 401 && !retried) { tok = null; return apiTrack(p, b, true); }
  if (r.status === 400 || r.status === 404) throw new ApiError("NOT_FOUND", NOT_FOUND, 404);
  if (r.status === 403) throw new ApiError("SPOTIFY_FORBIDDEN", "Spotify refused the Web API request (HTTP 403). In Development Mode the app owner needs an active Spotify Premium subscription.", 502);
  if (r.status === 429) throw new ApiError("SPOTIFY_RATE_LIMIT", "Spotify is rate limiting this app.", 502);
  if (!r.ok) throw new ApiError("SPOTIFY_UPSTREAM", `The Spotify Web API answered HTTP ${r.status}.`, 502);
  const j = await json(r);
  if (!j?.name) throw new ApiError("SPOTIFY_UPSTREAM", "The Spotify Web API returned no track data.", 502);
  return { ...p, title: String(j.name).slice(0, 200), artist: (j.artists ?? []).map((a: { name: string }) => a.name).join(", ") || undefined, durationSec: j.duration_ms ? Math.round(j.duration_ms / 1000) : undefined, artworkUrl: j.album?.images?.[0]?.url, via: "spotify-webapi" };
}
type Embed = { kind: string; id: string };
/** Official, keyless oEmbed. Documented response: title + thumbnail + embed HTML. It has no artist field. */
async function oembed(url: string, b: Budget): Promise<{ title: string; artworkUrl?: string; embed?: Embed }> {
  let r: Response;
  try { r = await fetchRetry(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`, {}, { timeout: 3000, retries: 1, budget: b }); }
  catch (e) { throw e instanceof ApiError && e.code === "NETWORK" ? new ApiError("SPOTIFY_UNAVAILABLE", "MURIX couldn't reach Spotify (network error or timeout). Please try again in a moment.", 502) : e; }
  if (r.status === 400 || r.status === 404) throw new ApiError("NOT_FOUND", NOT_FOUND, 404);
  if (!r.ok) throw new ApiError("SPOTIFY_UNAVAILABLE", `Spotify's public link service answered HTTP ${r.status}. Please try again shortly.`, 502);
  const j = await json(r);
  if (!j?.title) throw new ApiError("SPOTIFY_UNAVAILABLE", "Spotify returned no details for that link.", 502);
  const src = String(j.iframe_url ?? j.html ?? "").match(/open\.spotify\.com\/embed\/(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]{22})/i);
  return { title: String(j.title).slice(0, 200), artworkUrl: typeof j.thumbnail_url === "string" ? j.thumbnail_url : undefined, embed: src ? { kind: src[1].toLowerCase(), id: src[2] } : undefined };
}
/** Public metadata only (title/artist/duration/artwork). No audio, previews or stream data is ever requested. */
export async function spotifyMeta(p: P, b: Budget, opts: { webApi?: boolean } = {}): Promise<TrackMeta> {
  let degraded: TrackMeta["degraded"];
  if (opts.webApi !== false && hasSpotifyApi() && p.kind === "track") {
    try { return await apiTrack(p, b); }
    catch (e) {
      if (!(e instanceof ApiError) || e.code === "NOT_FOUND") throw e;
      degraded = { code: e.code, message: e.message };
      console.warn(`[murix] Spotify Web API unavailable (${e.code}); falling back to title-only oEmbed.`);
    }
  }
  const o = await oembed(p.url, b);
  return { ...p, title: o.title, artworkUrl: o.artworkUrl, via: "spotify-oembed", degraded };
}
/** Turns a spotify.link share address into the canonical open.spotify.com link using Spotify's documented oEmbed support for short links. */
export async function resolveShortLink(url: string, b: Budget): Promise<P> {
  const o = await oembed(url, b);
  if (!o.embed) throw new ApiError("SHORT_LINK", "Couldn't read that spotify.link address. Open it in your browser and paste the open.spotify.com link instead.", 422);
  if (/^(episode|show)$/.test(o.embed.kind)) throw new ApiError("UNSUPPORTED", "Podcast links aren't supported. MURIX matches music.", 422);
  return { kind: o.embed.kind as LinkKind, id: o.embed.id, url: `https://open.spotify.com/${o.embed.kind}/${o.embed.id}` };
}
