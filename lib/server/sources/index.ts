import type { Candidate, SourceStatus } from "../../types";
import type { Budget } from "../http";
import { internetArchive } from "./internet-archive";
import { jamendo } from "./jamendo";
import { openverse } from "./openverse";
import type { Query, Source } from "./types";
export const SOURCES: Source[] = [openverse, internetArchive, jamendo];
/** Queries every enabled source in parallel; one failing source never breaks the others. */
export async function searchAll(q: Query, b: Budget): Promise<{ cands: Candidate[]; status: SourceStatus[] }> {
  const active = SOURCES.filter((s) => s.enabled());
  const res = await Promise.allSettled(active.map((s) => s.search(q, b)));
  const seen = new Set<string>(); const cands: Candidate[] = []; const status: SourceStatus[] = [];
  res.forEach((r, i) => {
    const s = active[i];
    if (r.status === "fulfilled") { status.push({ id: s.id, name: s.name, ok: true, count: r.value.length }); for (const c of r.value) if (!seen.has(c.fileUrl)) { seen.add(c.fileUrl); cands.push(c); } }
    else status.push({ id: s.id, name: s.name, ok: false, count: 0, error: r.reason?.code ?? "FAILED" });
  });
  return { cands, status };
}
