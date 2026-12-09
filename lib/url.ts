export type LinkKind = "track" | "album" | "playlist" | "artist";
export type Parsed = { ok: true; kind: LinkKind; id: string; url: string } | { ok: false; reason: string };
/** Pure, client-side validation. Never fetches anything. */
export function parseLink(raw: string): Parsed {
  const s = raw.trim();
  if (!s) return { ok: false, reason: "Paste a link first." };
  if (s.length > 300) return { ok: false, reason: "That link is too long." };
  let u: URL;
  try { u = new URL(s); } catch { return { ok: false, reason: "That doesn't look like a valid URL." }; }
  if (u.protocol !== "https:") return { ok: false, reason: "Only secure https:// links are accepted." };
  if (u.hostname !== "open.spotify.com") return { ok: false, reason: "Only open.spotify.com links are recognised right now." };
  const m = u.pathname.replace(/^\/intl-[a-z-]+/i, "").match(/^\/(track|album|playlist|artist)\/([A-Za-z0-9]{22})\/?$/);
  if (!m) return { ok: false, reason: "Spotify link not recognised. Use a track, album, playlist or artist link." };
  return { ok: true, kind: m[1] as LinkKind, id: m[2], url: `https://open.spotify.com/${m[1]}/${m[2]}` };
}
