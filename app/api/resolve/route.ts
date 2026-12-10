import { handle } from "@/lib/server/handler";
import { ApiError } from "@/lib/server/http";
import { resolveLink } from "@/lib/server/resolve";
import { resolveShortLink } from "@/lib/server/spotify";
import { parseLink } from "@/lib/url";
export const runtime = "nodejs";
export const maxDuration = 10;
export const dynamic = "force-dynamic";
export const GET = (req: Request) =>
  handle(req, async (b) => {
    const p = parseLink(new URL(req.url).searchParams.get("url") ?? "");
    if (!p.ok) throw new ApiError("BAD_LINK", p.reason, 400);
    const target = p.short ? await resolveShortLink(p.url, b) : p;
    const data = await resolveLink(target, b);
    return { data, ttl: data.sources.every((s) => s.ok) && !data.meta.degraded ? 1800 : 60 };
  });
