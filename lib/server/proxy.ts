import { Budget, fetchRetry } from "./http";
import { allow, clientIp } from "./ratelimit";
import { isAllowedAudioUrl, isAllowedImageUrl } from "./safe-url";
import { checkSig, signingEnabled } from "./sign";
export const LIMITS = { audio: 30 * 1024 * 1024, image: 1.5 * 1024 * 1024 };
const AUDIO_EXT = /\.(mp3|ogg|oga|flac|wav|m4a|opus)$/i;
const fail = (status: number, code: string, message: string) =>
  Response.json({ ok: false, error: { code, message } }, { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } });
/** Streams a verified, signed file from an allowlisted host. Hard size cap, no cookies, no caching. */
export async function proxyAudio(req: Request): Promise<Response> {
  if (!allow(`audio:${clientIp(req)}`, 15)) return fail(429, "RATE_LIMITED", "Too many downloads. Please wait a minute.");
  const q = new URL(req.url).searchParams, kind = q.get("kind"), u = q.get("u") ?? "", s = q.get("s") ?? "";
  if (kind !== "audio" && kind !== "image") return fail(400, "BAD_REQUEST", "Invalid request.");
  if (!signingEnabled()) return fail(503, "PROXY_DISABLED", "In-app download routing isn't configured. Use the direct link instead.");
  const okHost = kind === "audio" ? isAllowedAudioUrl : isAllowedImageUrl;
  if (u.length > 700 || !okHost(u)) return fail(400, "BAD_URL", "That file location isn't allowed.");
  if (!checkSig(u, s)) return fail(403, "INVALID_SIGNATURE", "This download link has expired. Search again to refresh it.");
  const max = LIMITS[kind], b = new Budget(9000);
  try {
    let cur = u, r: Response | undefined;
    for (let hop = 0; hop <= 3; hop++) {
      if (!okHost(cur)) return fail(400, "BAD_URL", "That file location isn't allowed.");
      r = await fetchRetry(cur, { redirect: "manual", headers: { accept: "*/*" } }, { timeout: 8000, retries: 1, budget: b });
      if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { r.body?.cancel(); cur = new URL(r.headers.get("location")!, cur).toString(); r = undefined; continue; }
      break;
    }
    if (!r) return fail(502, "UPSTREAM", "Too many redirects from the source.");
    if (r.status !== 200 || !r.body) { r.body?.cancel(); return fail(502, "UPSTREAM", "The source couldn't provide this file."); }
    const mime = (r.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    const okType = kind === "audio" ? mime.startsWith("audio/") || mime === "application/ogg" || (mime === "application/octet-stream" && AUDIO_EXT.test(new URL(cur).pathname)) : mime === "image/jpeg" || mime === "image/png";
    if (!okType) { r.body.cancel(); return fail(415, "BAD_TYPE", "The source returned an unexpected file type."); }
    const len = Number(r.headers.get("content-length")) || 0;
    if (len > max) { r.body.cancel(); return fail(413, "TOO_LARGE", "This file is too large to download here."); }
    let n = 0;
    const cap = new TransformStream<Uint8Array, Uint8Array>({ transform(chunk, c) { n += chunk.byteLength; if (n > max) c.error(new Error("too large")); else c.enqueue(chunk); } });
    return new Response(r.body.pipeThrough(cap), { status: 200, headers: { "content-type": mime, ...(len ? { "content-length": String(len) } : {}), "cache-control": "private, no-store", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox", "content-disposition": 'attachment; filename="download"' } });
  } catch { return fail(504, "TIMEOUT", "The source took too long to respond."); }
}
