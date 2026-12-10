export type LinkKind = "track" | "album" | "playlist" | "artist";
export type ParsedTrack = { ok: true; short?: false; kind: LinkKind; id: string; url: string };
/** A spotify.link share address: the server resolves it (via Spotify's oEmbed) to a canonical link. */
export type ParsedShort = { ok: true; short: true; url: string };
export type Parsed = ParsedTrack | ParsedShort | { ok: false; reason: string };
const ID = "[A-Za-z0-9]{22}";
const FOUND = new RegExp(`(?:https?:\\/\\/)?(?:open|play)\\.spotify\\.com\\/[^\\s<>"')\\]]+|https?:\\/\\/spotify\\.link\\/[^\\s<>"')\\]]+|spotify:(?:track|album|playlist|artist|episode|show):${ID}`, "i");
/** Pulls the Spotify link out of pasted text, e.g. the "Song by Artist https://…" text that phone share sheets produce. */
export function extractSpotifyLink(text: string): string | null {
  const m = text.match(FOUND); return m ? m[0].replace(/[?&#].*$/, "").replace(/[.,;:!?]+$/, "") : null;
}
const fail = (reason: string): Parsed => ({ ok: false, reason });
const PODCAST = "Podcast links aren't supported. MURIX matches music tracks, albums, playlists and artists.";
const canon = (kind: string, id: string): Parsed => /^(episode|show)$/i.test(kind) ? fail(PODCAST) : { ok: true, kind: kind.toLowerCase() as LinkKind, id, url: `https://open.spotify.com/${kind.toLowerCase()}/${id}` };
/** Pure, client-side validation. Never fetches anything; the URL it returns is rebuilt from the ID, never echoed. */
export function parseLink(raw: string): Parsed {
  const text = raw.trim();
  if (!text) return fail("Paste a link first.");
  if (text.length > 1000) return fail("That text is too long. Paste just the Spotify link.");
  let s = extractSpotifyLink(text) ?? text;
  if (s.length > 300) return fail("That link is too long.");
  const uri = s.match(new RegExp(`^spotify:(track|album|playlist|artist|episode|show):(${ID})$`, "i"));
  if (uri) return canon(uri[1], uri[2]);
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `https://${s}`;
  let u: URL;
  try { u = new URL(s); } catch { return fail("That doesn't look like a valid URL."); }
  if (u.protocol !== "https:") return fail("Only secure https:// links are accepted.");
  const host = u.hostname.toLowerCase();
  if (host === "spotify.link") return /^\/[A-Za-z0-9]{4,40}\/?$/.test(u.pathname) ? { ok: true, short: true, url: `https://spotify.link${u.pathname.replace(/\/$/, "")}` } : fail("That spotify.link address looks incomplete. Copy the whole link.");
  if (host !== "open.spotify.com" && host !== "play.spotify.com") return fail("Only open.spotify.com links (and spotify.link share links) are recognised.");
  const path = u.pathname.replace(/^\/intl-[a-z-]+/i, "");
  const m = path.match(new RegExp(`^\\/(?:embed\\/)?(track|album|playlist|artist|episode|show)\\/(${ID})\\/?$`, "i")) ?? path.match(new RegExp(`^\\/user\\/[^/]+\\/(playlist)\\/(${ID})\\/?$`, "i"));
  if (!m) return fail("Spotify link not recognised. Use a track, album, playlist or artist link.");
  return canon(m[1], m[2]);
}
