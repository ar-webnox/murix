import { allow, clientIp } from "@/lib/server/ratelimit";
import { Budget } from "@/lib/server/http";
import { configChecks, liveChecks } from "@/lib/server/status";
export const runtime = "nodejs";
export const maxDuration = 10;
export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store", "x-content-type-options": "nosniff" };
/** GET /api/status: which integrations are configured. Add ?live=1 to also call Spotify, Jamendo and the catalogs from this deployment. Never returns secrets. */
export async function GET(req: Request) {
  const live = new URL(req.url).searchParams.get("live") === "1";
  if (!allow(`status:${clientIp(req)}`, live ? 4 : 20)) return Response.json({ ok: false, error: { code: "RATE_LIMITED", message: "Too many status checks. Wait a minute." } }, { status: 429, headers: H });
  const checks = [...configChecks(), ...(live ? await liveChecks(new Budget(8500)) : [])];
  return Response.json({ ok: !checks.some((c) => c.state === "fail"), live, deployment: { env: process.env.VERCEL_ENV ?? "local", commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null, region: process.env.VERCEL_REGION ?? null }, checks }, { headers: H });
}
