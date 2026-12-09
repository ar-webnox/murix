/** Per-instance TTL cache with in-flight de-duplication. The CDN (s-maxage) is the main cache on Vercel. */
const store = new Map<string, { v: unknown; exp: number }>();
const inflight = new Map<string, Promise<unknown>>();
const MAX = 300;
export function clearCache() { store.clear(); inflight.clear(); }
export async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>, ok: (v: T) => boolean = () => true): Promise<T> {
  const hit = store.get(key);
  if (hit && hit.exp > Date.now()) { store.delete(key); store.set(key, hit); return hit.v as T; }
  const run = inflight.get(key) as Promise<T> | undefined;
  if (run) return run;
  const p = fn().then((v) => { if (ok(v)) { store.set(key, { v, exp: Date.now() + ttlMs }); if (store.size > MAX) store.delete(store.keys().next().value as string); } return v; }).finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}
