const UA = "MURIX/0.2 (+https://github.com/ar-webnox; free music discovery)";
export class ApiError extends Error {
  constructor(public code: string, message: string, public status = 502) { super(message); }
}
/** Shared time budget so a whole request stays inside the serverless limit. */
export class Budget {
  private end: number;
  constructor(ms: number) { this.end = Date.now() + ms; }
  left() { return this.end - Date.now(); }
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function fetchRetry(url: string, init: RequestInit = {}, o: { timeout?: number; retries?: number; budget?: Budget } = {}): Promise<Response> {
  const { timeout = 3000, retries = 1, budget } = o;
  let last: unknown;
  for (let i = 0; i <= retries; i++) {
    const ms = Math.min(timeout, budget ? budget.left() : timeout);
    if (ms < 200) throw new ApiError("TIMEOUT", "The request ran out of time.", 504);
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), ms);
    try {
      const r = await fetch(url, { ...init, signal: ac.signal, headers: { "user-agent": UA, accept: "application/json", ...(init.headers as Record<string, string>) } });
      if ((r.status === 429 || r.status >= 500) && i < retries) { last = new ApiError("UPSTREAM", `HTTP ${r.status}`); r.body?.cancel(); await sleep(250 * (i + 1)); continue; }
      return r;
    } catch (e) { last = e; if (i < retries) await sleep(250 * (i + 1)); } finally { clearTimeout(t); }
  }
  throw last instanceof ApiError ? last : new ApiError("NETWORK", "An upstream service failed or timed out.", 504);
}
export async function getJson<T = any>(url: string, init?: RequestInit, o?: Parameters<typeof fetchRetry>[2]): Promise<T> {
  const r = await fetchRetry(url, init, o);
  if (!r.ok) throw new ApiError(r.status === 404 ? "NOT_FOUND" : "UPSTREAM", `Upstream returned HTTP ${r.status}`, r.status === 404 ? 404 : 502);
  try { return (await r.json()) as T; } catch { throw new ApiError("UPSTREAM", "Upstream sent an unreadable response.", 502); }
}
