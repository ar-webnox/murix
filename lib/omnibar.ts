export type Mode = "link" | "search";
/** One input, two jobs: anything that looks like a link is resolved, everything else is searched. */
export function detectMode(v: string): Mode | null {
  const t = v.trim(); if (!t) return null;
  return /^(https?:\/\/|spotify:|www\.)/i.test(t) || /(^|[/.])spotify\.com/i.test(t) ? "link" : "search";
}
export function normalizeLink(v: string): string { const t = v.trim(); return /^(open\.)?spotify\.com/i.test(t) || /^www\./i.test(t) ? `https://${t.replace(/^www\./i, "")}` : t; }
