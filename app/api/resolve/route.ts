import { handle } from "@/lib/server/handler";
import { ApiError } from "@/lib/server/http";
import { resolveLink } from "@/lib/server/resolve";
import { parseLink } from "@/lib/url";
export const runtime = "nodejs";
export const maxDuration = 10;
export const dynamic = "force-dynamic";
export const GET = (req: Request) =>
  handle(req, async (b) => {
    const p = parseLink(new URL(req.url).searchParams.get("url") ?? "");
    if (!p.ok) throw new ApiError("BAD_LINK", p.reason, 400);
    const data = await resolveLink(p, b);
    return { data, ttl: data.sources.every((s) => s.ok) ? 1800 : 60 };
  });
