/** Pure matching helpers shared by server code and tests. */
export const norm = (s: string) =>
  s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, " ")
    .replace(/\s-\s(?:\d{4}\s)?(?:remaster|remastered|live|mono|stereo|radio edit|single version|version|edit|mix).*$/, " ")
    .replace(/\b(?:feat|ft|featuring)\b.*$/, " ")
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
const toks = (s: string) => new Set(norm(s).split(" ").filter(Boolean));
function lev(a: string, b: string) {
  if (a === b) return 0;
  const m = a.length, n = b.length; if (!m || !n) return Math.max(m, n);
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[n];
}
export function sim(a: string, b: string): number {
  const x = norm(a), y = norm(b); if (!x || !y) return 0; if (x === y) return 1;
  const A = toks(a), B = toks(b); let inter = 0; A.forEach((t) => B.has(t) && inter++);
  const jac = inter / (A.size + B.size - inter);
  const l = 1 - lev(x.slice(0, 120), y.slice(0, 120)) / Math.max(x.length, y.length, 1);
  // Edit distance only counts for near-identical strings (spacing/punctuation); one-letter word swaps are different songs.
  return Math.max(jac, l >= 0.95 ? l : 0);
}
/** Fraction of query tokens present in text. */
export function coverage(q: string, text: string): number {
  const Q = toks(q), T = toks(text); if (!Q.size) return 0; let n = 0; Q.forEach((t) => T.has(t) && n++); return n / Q.size;
}
type T = { title: string; artist?: string; durationSec?: number };
export type MatchScore = { score: number; verdict: "exact" | "similar" | "alternative" };
export function scoreMatch(target: T, cand: T): MatchScore {
  const t = sim(target.title, cand.title);
  const parts: [number, number][] = [[t, 0.55]];
  let a = 0;
  if (target.artist && cand.artist) {
    const A = toks(target.artist), B = toks(cand.artist); let inter = 0; A.forEach((x) => B.has(x) && inter++);
    a = Math.max(sim(target.artist, cand.artist), inter && inter === Math.min(A.size, B.size) ? 0.9 : 0);
    parts.push([a, 0.3]);
  }
  let durDiff: number | undefined;
  if (target.durationSec && cand.durationSec) {
    durDiff = Math.abs(target.durationSec - cand.durationSec);
    parts.push([durDiff <= 3 ? 1 : durDiff <= 10 ? 0.6 : durDiff <= 30 ? 0.2 : 0, 0.15]);
  }
  const w = parts.reduce((s, p) => s + p[1], 0);
  const score = parts.reduce((s, p) => s + p[0] * p[1], 0) / w;
  const artistKnown = !!(target.artist && cand.artist);
  let verdict: MatchScore["verdict"] = "alternative";
  if (score >= 0.6 && t >= 0.7 && !(artistKnown && a < 0.4)) verdict = "similar"; // same title, clearly different artist = different song
  if (score >= 0.88 && t >= 0.9 && artistKnown && a >= 0.7 && (durDiff === undefined || durDiff <= 20)) verdict = "exact";
  return { score: Math.round(score * 1000) / 1000, verdict };
}
