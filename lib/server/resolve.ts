import { coverage, scoreMatch, sim } from "../match";
import type { LinkKind } from "../url";
import type { ResolveResult, SearchResult, VerifiedTrack } from "../types";
import { cached } from "./cache";
import { ApiError, Budget } from "./http";
import { searchAll } from "./sources";
import { spotifyMeta } from "./spotify";
import { verifyMany } from "./verify";
type P = { kind: LinkKind; id: string; url: string };
const allDown = (s: { ok: boolean }[]) => s.length > 0 && s.every((x) => !x.ok);

export function resolveLink(p: P, b: Budget): Promise<ResolveResult> {
  return cached(`resolve:${p.kind}:${p.id}`, 10 * 60_000, () => doResolve(p, b), (r) => r.sources.every((s) => s.ok) && !r.meta.degraded);
}
async function doResolve(p: P, b: Budget): Promise<ResolveResult> {
  const meta = await spotifyMeta(p, b);
  if (meta.kind !== "track")
    return { meta, status: "unsupported", message: `${meta.kind[0].toUpperCase()}${meta.kind.slice(1)} links are recognised, but matching works one track at a time. Open a track and paste its link.`, matches: [], alternatives: [], sources: [] };
  const { cands, status } = await searchAll({ text: `${meta.title} ${meta.artist ?? ""}`.trim(), title: meta.title, artist: meta.artist }, b);
  if (allDown(status)) throw new ApiError("SOURCES_DOWN", "None of the music sources responded. Please try again in a moment.", 503);
  const ranked = cands.map((c) => ({ c, m: scoreMatch(meta, c) })).filter((x) => x.m.score >= 0.35).sort((a, z) => z.m.score - a.m.score).slice(0, 6);
  const ver = await verifyMany(ranked.map((x) => x.c), b);
  const info = new Map(ranked.map((x) => [x.c.fileUrl, x.m]));
  const tracks: VerifiedTrack[] = ver.map((v) => ({ ...v, score: info.get(v.fileUrl)!.score, verdict: info.get(v.fileUrl)!.verdict })).sort((a, z) => z.score! - a.score!);
  const matches = tracks.filter((t) => t.verdict !== "alternative");
  const alternatives = tracks.filter((t) => t.verdict === "alternative").slice(0, 3);
  const exact = matches.some((t) => t.verdict === "exact");
  const message = exact ? "A verified, freely licensed source was found for this track."
    : matches.length ? "A possible match was found. Listen and confirm it's the right recording before you download."
    : `No freely licensed source was found for this track. Most commercial releases aren't offered under free licenses.${alternatives.length ? " These free tracks are similar, but they are different recordings." : " You can try searching free music below."}`;
  return { meta, status: exact ? "available" : matches.length ? "possible" : "unavailable", message, matches, alternatives, sources: status };
}

export function searchTracks(q: string, b: Budget): Promise<SearchResult> {
  return cached(`search:${q.toLowerCase()}`, 10 * 60_000, async () => {
    const { cands, status } = await searchAll({ text: q }, b);
    if (allDown(status)) throw new ApiError("SOURCES_DOWN", "None of the music sources responded. Please try again in a moment.", 503);
    const rank = (t: string) => coverage(q, t) * 0.7 + sim(q, t) * 0.3;
    const top = cands.map((c) => ({ c, cov: coverage(q, `${c.title} ${c.artist ?? ""}`), r: rank(`${c.title} ${c.artist ?? ""}`) })).filter((x) => x.cov >= 0.5).sort((a, z) => z.r - a.r).slice(0, 8);
    const results = (await verifyMany(top.map((x) => x.c), b)).slice(0, 6);
    return { query: q, results, sources: status };
  }, (r) => r.sources.every((s) => s.ok));
}
