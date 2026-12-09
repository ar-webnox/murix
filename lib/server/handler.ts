import { ApiError, Budget } from "./http";
import { allow, clientIp } from "./ratelimit";
const json = (body: unknown, status: number, extra: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "x-content-type-options": "nosniff", ...extra } });
/** Shared wrapper: rate limit, time budget, uniform error envelope and CDN cache headers. */
export async function handle(req: Request, fn: (b: Budget) => Promise<{ data: unknown; ttl: number }>) {
  if (!allow(clientIp(req))) return json({ ok: false, error: { code: "RATE_LIMITED", message: "Too many requests. Please wait a minute and try again." } }, 429, { "retry-after": "60", "cache-control": "no-store" });
  try {
    const { data, ttl } = await fn(new Budget(8500));
    return json({ ok: true, data }, 200, { "cache-control": `public, s-maxage=${ttl}, stale-while-revalidate=86400` });
  } catch (e) {
    const err = e instanceof ApiError ? e : new ApiError("INTERNAL", "Something went wrong on our side. Please try again.", 500);
    return json({ ok: false, error: { code: err.code, message: err.message } }, err.status, { "cache-control": "no-store" });
  }
}
