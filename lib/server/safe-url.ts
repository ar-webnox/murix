import { ApiError, Budget, fetchRetry } from "./http";
/** Audio may only be fetched/linked from these domains (and their subdomains): blocks SSRF and untrusted hosts. */
export const AUDIO_HOSTS = ["archive.org", "jamendo.com", "wikimedia.org", "freemusicarchive.org", "ccmixter.org"];
export const IMAGE_HOSTS = [...AUDIO_HOSTS, "openverse.org"];
function hostOk(raw: string, hosts: string[]): boolean {
  let u: URL; try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return false;
  const h = u.hostname.toLowerCase();
  if (/^[\d.]+$/.test(h) || h.includes(":") || h === "localhost") return false;
  return hosts.some((d) => h === d || h.endsWith("." + d));
}
export const isAllowedAudioUrl = (raw: string) => hostOk(raw, AUDIO_HOSTS);
export const isAllowedImageUrl = (raw: string) => hostOk(raw, IMAGE_HOSTS);
export type VerifyResult = { ok: boolean; mime?: string; bytes?: number; reason?: string };
const AUDIO_EXT = /\.(mp3|ogg|oga|flac|wav|m4a|opus)$/i;
async function probe(url: string, method: "HEAD" | "GET", b: Budget) {
  const r = await fetchRetry(url, { method, redirect: "manual", headers: { accept: "*/*", ...(method === "GET" ? { range: "bytes=0-0" } : {}) } }, { timeout: 2500, retries: 0, budget: b });
  if (method === "GET") r.body?.cancel();
  return r;
}
/** Confirms a file really exists and is audio. Follows at most 3 redirects, each re-checked against the allowlist. */
export async function verifyAudio(url: string, b: Budget): Promise<VerifyResult> {
  let cur = url;
  try {
    for (let hop = 0; hop <= 3; hop++) {
      if (!isAllowedAudioUrl(cur)) return { ok: false, reason: "Host not allowed" };
      let r = await probe(cur, "HEAD", b);
      if ([403, 405, 501].includes(r.status)) r = await probe(cur, "GET", b);
      if (r.status >= 300 && r.status < 400) { const loc = r.headers.get("location"); if (!loc) return { ok: false, reason: "Bad redirect" }; cur = new URL(loc, cur).toString(); continue; }
      if (r.status !== 200 && r.status !== 206) return { ok: false, reason: `HTTP ${r.status}` };
      const mime = (r.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
      const path = new URL(cur).pathname;
      const okType = mime.startsWith("audio/") || mime === "application/ogg" || (mime === "application/octet-stream" && AUDIO_EXT.test(path));
      if (!okType) return { ok: false, reason: `Not audio (${mime || "unknown"})` };
      const total = r.headers.get("content-range")?.match(/\/(\d+)$/)?.[1] ?? r.headers.get("content-length");
      const bytes = total ? Number(total) : undefined;
      if (r.status === 200 && bytes === 0) return { ok: false, reason: "Empty file" };
      return { ok: true, mime, bytes: bytes && bytes > 1 ? bytes : undefined };
    }
    return { ok: false, reason: "Too many redirects" };
  } catch (e) { return { ok: false, reason: e instanceof ApiError ? e.message : "Check failed" }; }
}
