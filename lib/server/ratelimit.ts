/** Best-effort per-instance limiter (serverless instances do not share memory; see docs/SOURCES.md). */
const hits = new Map<string, { n: number; reset: number }>();
export function allow(key: string, limit = 40, windowMs = 60_000, now = Date.now()): boolean {
  if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
  const h = hits.get(key);
  if (!h || h.reset < now) { hits.set(key, { n: 1, reset: now + windowMs }); return true; }
  return ++h.n <= limit;
}
export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
