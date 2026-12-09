import { handle } from "@/lib/server/handler";
import { ApiError } from "@/lib/server/http";
import { searchTracks } from "@/lib/server/resolve";
export const runtime = "nodejs";
export const maxDuration = 10;
export const dynamic = "force-dynamic";
export const GET = (req: Request) =>
  handle(req, async (b) => {
    const q = (new URL(req.url).searchParams.get("q") ?? "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim();
    if (q.length < 2 || q.length > 100) throw new ApiError("BAD_QUERY", "Enter between 2 and 100 characters to search.", 400);
    const data = await searchTracks(q, b);
    return { data, ttl: data.sources.every((s) => s.ok) ? 1800 : 60 };
  });
