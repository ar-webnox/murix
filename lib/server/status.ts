import { ApiError, Budget } from "./http";
import { env } from "./env";
import { internetArchive } from "./sources/internet-archive";
import { jamendo } from "./sources/jamendo";
import { openverse } from "./sources/openverse";
import { checkSig, signUrl, signingSecretInfo } from "./sign";
import { hasSpotifyApi, spotifyMeta } from "./spotify";
export type Check = { id: string; label: string; state: "pass" | "fail" | "warn" | "skip"; detail: string; code?: string };
export const TEST_TRACK = { kind: "track" as const, id: "0VjIjW4GlUZAMYd2vXMi3b", url: "https://open.spotify.com/track/0VjIjW4GlUZAMYd2vXMi3b" }; // a real, public Spotify track
const mk = (id: string, label: string, state: Check["state"], detail: string, code?: string): Check => ({ id, label, state, detail, code });
/** Instant checks: are the variables present and plausible? Never reveals a value. */
export function configChecks(): Check[] {
  const sp = { id: !!env("SPOTIFY_CLIENT_ID"), secret: !!env("SPOTIFY_CLIENT_SECRET") }, sig = signingSecretInfo();
  return [
    sp.id && sp.secret ? mk("spotify-config", "SPOTIFY_CLIENT_ID + SPOTIFY_CLIENT_SECRET", "pass", "Both are set.")
      : sp.id || sp.secret ? mk("spotify-config", "SPOTIFY_CLIENT_ID + SPOTIFY_CLIENT_SECRET", "warn", `Only ${sp.id ? "SPOTIFY_CLIENT_ID" : "SPOTIFY_CLIENT_SECRET"} is set. Set both or neither.`, "PARTIAL")
      : mk("spotify-config", "SPOTIFY_CLIENT_ID + SPOTIFY_CLIENT_SECRET", "skip", "Not set (optional). Spotify links are read through oEmbed: title only, no artist."),
    env("JAMENDO_CLIENT_ID") ? mk("jamendo-config", "JAMENDO_CLIENT_ID", "pass", "Set.") : mk("jamendo-config", "JAMENDO_CLIENT_ID", "skip", "Not set (optional). The Jamendo source is off."),
    sig.state === "set" ? mk("signing-config", "MURIX_SIGNING_SECRET", "pass", "Set. The /api/audio fallback proxy is enabled.")
      : sig.state === "dev-default" ? mk("signing-config", "MURIX_SIGNING_SECRET", "warn", "Not set; using the development default (never used in production).", "DEV_DEFAULT")
      : sig.state === "too-short" ? mk("signing-config", "MURIX_SIGNING_SECRET", "fail", "Set but shorter than 16 characters, so the proxy is disabled. Use e.g. `openssl rand -base64 32`.", "TOO_SHORT")
      : mk("signing-config", "MURIX_SIGNING_SECRET", "fail", "Missing in production. The /api/audio proxy is disabled; sources that block direct browser downloads fall back to a plain link.", "MISSING"),
  ];
}
async function run(id: string, label: string, fn: () => Promise<string>): Promise<Check> {
  try { return mk(id, label, "pass", await fn()); }
  catch (e) { return e instanceof ApiError ? mk(id, label, "fail", e.message, e.code) : mk(id, label, "fail", "Unexpected error.", "INTERNAL"); }
}
/** Real network checks, run from wherever the code runs (Vercel region or your laptop via `npm run check:env`). */
export async function liveChecks(b: Budget): Promise<Check[]> {
  const out: Promise<Check>[] = [];
  out.push(run("spotify-oembed", "Spotify oEmbed (keyless link metadata)", async () => {
    const m = await spotifyMeta(TEST_TRACK, b, { webApi: false });
    return `OK, returned title "${m.title}"${m.artworkUrl ? " and artwork" : ""}. (No artist: oEmbed doesn't provide one.)`;
  }));
  out.push(hasSpotifyApi() ? run("spotify-api", "Spotify Web API (Client ID + Secret)", async () => {
    const m = await spotifyMeta(TEST_TRACK, b);
    if (m.via !== "spotify-webapi") throw new ApiError(m.degraded?.code ?? "SPOTIFY_API", m.degraded?.message ?? "Web API not used.");
    return `OK, token + track lookup worked (artist "${m.artist}", ${m.durationSec}s).`;
  }) : Promise.resolve(mk("spotify-api", "Spotify Web API (Client ID + Secret)", "skip", "Credentials not set.")));
  out.push(jamendo.enabled() ? run("jamendo", "Jamendo API", async () => { const r = await jamendo.search({ text: "ambient" }, b); return `OK, Client ID accepted (${r.length} downloadable result${r.length === 1 ? "" : "s"} for "ambient").`; }) : Promise.resolve(mk("jamendo", "Jamendo API", "skip", "JAMENDO_CLIENT_ID not set.")));
  out.push(run("openverse", "Openverse (keyless)", async () => `OK, ${(await openverse.search({ text: "ambient" }, b)).length} results for "ambient".`));
  out.push(run("internet-archive", "Internet Archive (keyless)", async () => `OK, ${(await internetArchive.search({ text: "ambient" }, b)).length} files for "ambient".`));
  out.push(run("signing", "Download-link signing (MURIX_SIGNING_SECRET)", async () => {
    const u = "https://archive.org/download/x/a.mp3", s = signUrl(u);
    if (!s) throw new ApiError("SIGNING_DISABLED", "No usable signing secret, so /api/audio cannot sign or verify links.");
    if (!checkSig(u, s) || checkSig(u + "x", s)) throw new ApiError("SIGNING_BROKEN", "Signature round-trip failed.");
    return "OK, links sign and verify; tampered links are rejected.";
  }));
  return Promise.all(out);
}
