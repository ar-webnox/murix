import { extractSpotifyLink } from "./url";
export type Mode = "link" | "search";
/** One input, two jobs: anything that looks like a link is resolved, everything else is searched. */
export function detectMode(v: string): Mode | null {
  const t = v.trim(); if (!t) return null;
  return extractSpotifyLink(t) || /^(https?:\/\/|spotify:|www\.)/i.test(t) || /(^|[/.])spotify\.com/i.test(t) ? "link" : "search";
}
/** Reduces pasted text to just the link (share text, URIs) and adds a scheme to bare addresses. */
export function normalizeLink(v: string): string {
  const t = v.trim(), found = extractSpotifyLink(t); if (found) return /^(https?:|spotify:)/i.test(found) ? found : `https://${found}`;
  return /^(open\.)?spotify\.com/i.test(t) || /^www\./i.test(t) ? `https://${t.replace(/^www\./i, "")}` : t;
}
