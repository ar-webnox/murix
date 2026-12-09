/** Deterministic visuals: the same track always gets the same waveform and cover art. */
export function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(seed: number) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Bar heights (18-100) shaped like a song: smooth noise under a swelling envelope. */
export function peaks(seed: string, n: number): number[] {
  const r = rng(hash(seed)); let prev = 0.5;
  return Array.from({ length: n }, (_, i) => { prev = prev * 0.55 + r() * 0.45; const env = 0.45 + 0.55 * Math.pow(Math.sin((Math.PI * (i + 0.5)) / n), 0.6); return Math.round(18 + prev * 82 * env); });
}
