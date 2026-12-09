import type { ResolveResult, SearchResult, VerifiedTrack } from "./types";
export type CatalogTrack = VerifiedTrack;
async function call<T>(path: string, signal?: AbortSignal): Promise<T> {
  let r: Response;
  try { r = await fetch(path, { signal }); } catch (e) { if ((e as Error).name === "AbortError") throw e; throw new Error("Can't reach MURIX right now. Check your connection and try again."); }
  let j: { ok: boolean; data?: T; error?: { message?: string } };
  try { j = await r.json(); } catch { throw new Error("The server sent an unexpected response. Please try again."); }
  if (!j.ok) throw new Error(j.error?.message ?? "Request failed. Please try again.");
  return j.data as T;
}
export const searchCatalog = (q: string, signal?: AbortSignal) => call<SearchResult>(`/api/search?q=${encodeURIComponent(q)}`, signal);
export const resolveLink = (url: string, signal?: AbortSignal) => call<ResolveResult>(`/api/resolve?url=${encodeURIComponent(url)}`, signal);
