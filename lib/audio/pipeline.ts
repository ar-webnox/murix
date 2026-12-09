import type { VerifiedTrack } from "../types";
import { decodeToPcm } from "./decode";
import { abortError, encodeMp3, type PCM } from "./encode";
import { safeFilename } from "./filename";
import { buildId3, imageMime, looksMp3, withId3 } from "./id3";
import { policy } from "./policy";
export const MAX_BYTES = 30 * 1024 * 1024, MAX_CONVERT_BYTES = 20 * 1024 * 1024, MAX_ART_BYTES = 1.5 * 1024 * 1024;
export type Stage = "downloading" | "converting" | "tagging";
export type Progress = { stage: Stage; pct: number };
export type Result = { blob: Blob; filename: string; converted: boolean; tagged: boolean; note?: string };
export class DownloadError extends Error { constructor(public code: string, msg: string) { super(msg); } }
export type Options = { signal: AbortSignal; onProgress: (p: Progress) => void; quality: number; deps?: { decode?: (b: ArrayBuffer) => Promise<PCM>; encode?: typeof encodeMp3 } };
const EXT: Record<string, string> = { "audio/mpeg": "mp3", "audio/mp3": "mp3", "audio/ogg": "ogg", "application/ogg": "ogg", "audio/opus": "opus", "audio/flac": "flac", "audio/x-flac": "flac", "audio/wav": "wav", "audio/x-wav": "wav", "audio/wave": "wav", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/aac": "aac" };
const doFetch = (u: string, i: RequestInit) => globalThis.fetch(u, i);

async function readBody(r: Response, max: number, signal: AbortSignal, onBytes?: (n: number, total?: number) => void): Promise<Uint8Array> {
  const total = Number(r.headers.get("content-length")) || undefined;
  if (total && total > max) throw new DownloadError("TOO_LARGE", "This file is too large to download here.");
  if (!r.body) { const b = new Uint8Array(await r.arrayBuffer()); if (b.length > max) throw new DownloadError("TOO_LARGE", "This file is too large to download here."); return b; }
  const rd = r.body.getReader(), parts: Uint8Array[] = []; let got = 0;
  for (;;) {
    if (signal.aborted) { rd.cancel().catch(() => {}); throw abortError(); }
    const { done, value } = await rd.read(); if (done) break;
    got += value.length; if (got > max) { rd.cancel().catch(() => {}); throw new DownloadError("TOO_LARGE", "This file is too large to download here."); }
    parts.push(value); onBytes?.(got, total);
  }
  const out = new Uint8Array(got); let p = 0; for (const x of parts) { out.set(x, p); p += x.length; } return out;
}
/** Direct browser fetch first (no server bandwidth); on a CORS/network failure use the signed same-origin proxy. */
async function fetchBytes(url: string, sig: string | undefined, kind: "audio" | "image", max: number, signal: AbortSignal, onBytes?: (n: number, t?: number) => void) {
  const init: RequestInit = { signal, credentials: "omit", referrerPolicy: "no-referrer" };
  const get = async (href: string) => { const r = await doFetch(href, init); if (!r.ok) throw new DownloadError(r.status === 413 ? "TOO_LARGE" : "HTTP", r.status === 413 ? "This file is too large to download here." : `The source answered with an error (${r.status}).`); return { data: await readBody(r, max, signal, onBytes), mime: (r.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase() }; };
  try { return await get(url); } catch (e) {
    if (signal.aborted || (e instanceof DownloadError) || (e as Error).name === "AbortError") throw e;
    if (!sig) throw new DownloadError("NO_ROUTE", "This source doesn't allow in-browser downloads.");
    return await get(`/api/audio?kind=${kind}&u=${encodeURIComponent(url)}&s=${encodeURIComponent(sig)}`);
  }
}
async function fetchArt(t: VerifiedTrack, signal: AbortSignal) {
  if (!t.artworkUrl) return undefined;
  const ac = new AbortController(), kill = () => ac.abort(), to = setTimeout(kill, 6000); signal.addEventListener("abort", kill);
  try { const { data } = await fetchBytes(t.artworkUrl, t.artSig, "image", MAX_ART_BYTES, ac.signal); const mime = imageMime(data); return mime ? { mime, data } : undefined; }
  catch { if (signal.aborted) throw abortError(); return undefined; } // artwork is best-effort
  finally { clearTimeout(to); signal.removeEventListener("abort", kill); }
}
export async function runDownload(t: VerifiedTrack, o: Options): Promise<Result> {
  const { signal } = o, pol = policy(t.license), mimeMp3 = /mpeg|mp3/.test(t.mime);
  const dlShare = pol.modify && !mimeMp3 ? 0.5 : 0.9, emit = (stage: Stage, f: number) => o.onProgress({ stage, pct: Math.max(0, Math.min(100, Math.round(f * 100))) });
  emit("downloading", 0);
  const src = await fetchBytes(t.fileUrl, t.fileSig, "audio", MAX_BYTES, signal, (n, tot) => emit("downloading", (tot ? n / tot : 1 - 1 / (1 + n / 2e6)) * dlShare));
  let out = src.data, isMp3 = looksMp3(out), converted = false, note: string | undefined;
  let ext = isMp3 ? "mp3" : EXT[src.mime] ?? EXT[t.mime] ?? (new URL(t.fileUrl).pathname.match(/\.([a-z0-9]{2,4})$/i)?.[1]?.toLowerCase() ?? "audio");
  if (!isMp3) {
    if (!pol.modify) note = `Saved in its original ${ext.toUpperCase()} format because ${pol.reason}.`;
    else if (out.length > MAX_CONVERT_BYTES) note = `Saved in its original ${ext.toUpperCase()} format because the file is too large to convert on this device.`;
    else {
      try {
        const pcm = await (o.deps?.decode ?? decodeToPcm)(out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer);
        out = await (o.deps?.encode ?? encodeMp3)(pcm, o.quality, { signal, onProgress: (f) => emit("converting", 0.5 + f * 0.45) });
        isMp3 = true; converted = true; ext = "mp3";
      } catch (e) { if (signal.aborted) throw abortError(); note = `Saved in its original ${ext.toUpperCase()} format because this browser couldn't convert it.`; }
    }
  } else note = converted ? undefined : "Saved as MP3 exactly as provided (no re-encoding).";
  let tagged = false;
  if (isMp3 && pol.modify) {
    emit("tagging", 0.96);
    const art = await fetchArt(t, signal);
    out = withId3(out, buildId3({ title: t.title, artist: t.artist, art, encodedBy: "MURIX", copyright: `${t.license}${t.artist ? ` – ${t.artist}` : ""}`, comment: [t.license, t.licenseUrl, `Source: ${t.sourceName}`].filter(Boolean).join(" · "), url: t.landingUrl }));
    tagged = true;
  } else if (isMp3 && !pol.modify) note = `Saved untouched because ${pol.reason}.`;
  if (signal.aborted) throw abortError();
  emit("tagging", 1);
  return { blob: new Blob([out as BlobPart], { type: isMp3 ? "audio/mpeg" : src.mime || "application/octet-stream" }), filename: safeFilename(t.artist, t.title, ext), converted, tagged, note };
}
