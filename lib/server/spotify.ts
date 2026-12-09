import type { LinkKind } from "../url";
import type { TrackMeta } from "../types";
import { ApiError, Budget, fetchRetry, getJson } from "./http";
type P = { kind: LinkKind; id: string; url: string };
let tok: { v: string; exp: number } | null = null;
export const hasSpotifyApi = () => !!(process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_CLIENT_SECRET);
async function token(b: Budget) {
  if (tok && tok.exp > Date.now() + 30_000) return tok.v;
  const auth = Buffer.from(`${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`).toString("base64");
  const r = await fetchRetry("https://accounts.spotify.com/api/token", { method: "POST", headers: { authorization: `Basic ${auth}`, "content-type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials" }, { timeout: 2500, retries: 0, budget: b });
  if (!r.ok) throw new ApiError("SPOTIFY_AUTH", "Spotify credentials were rejected.", 502);
  const j = await r.json();
  tok = { v: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return tok.v;
}
/** Public metadata only (title/artist/duration/artwork). No audio, previews or stream data is ever requested. */
export async function spotifyMeta(p: P, b: Budget): Promise<TrackMeta> {
  if (hasSpotifyApi() && p.kind === "track") {
    try {
      const t = await token(b);
      const j = await getJson(`https://api.spotify.com/v1/tracks/${p.id}`, { headers: { authorization: `Bearer ${t}` } }, { timeout: 2500, retries: 1, budget: b });
      return { ...p, title: String(j.name), artist: (j.artists ?? []).map((a: { name: string }) => a.name).join(", ") || undefined, durationSec: j.duration_ms ? Math.round(j.duration_ms / 1000) : undefined, artworkUrl: j.album?.images?.[0]?.url, via: "spotify-webapi" };
    } catch (e) { if (e instanceof ApiError && e.code === "NOT_FOUND") throw new ApiError("NOT_FOUND", "Spotify couldn't find that link. Check that it's correct and public.", 404); /* otherwise fall back to oEmbed */ }
  }
  try {
    const j = await getJson(`https://open.spotify.com/oembed?url=${encodeURIComponent(p.url)}`, undefined, { timeout: 3000, retries: 1, budget: b });
    if (!j?.title) throw new ApiError("UPSTREAM", "Spotify returned no metadata.", 502);
    return { ...p, title: String(j.title).slice(0, 200), artworkUrl: typeof j.thumbnail_url === "string" ? j.thumbnail_url : undefined, via: "spotify-oembed" };
  } catch (e) {
    if (e instanceof ApiError && (e.code === "NOT_FOUND")) throw new ApiError("NOT_FOUND", "Spotify couldn't find that link. Check that it's correct and public.", 404);
    if (e instanceof ApiError && e.code === "TIMEOUT") throw e;
    throw new ApiError("SPOTIFY_UNAVAILABLE", "Couldn't read details from Spotify right now. Please try again shortly.", 502);
  }
}
