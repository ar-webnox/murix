import type { Progress, Result } from "./pipeline";
export type Job = { stage: "running" | "done" | "error" | "cancelled"; pct: number; label: string; filename?: string; note?: string; error?: string; code?: string };
export type Runner = (o: { signal: AbortSignal; onProgress: (p: Progress) => void }) => Promise<Result>;
const LABEL = { downloading: "Downloading", converting: "Converting to MP3", tagging: "Adding tags" } as const;
/** Framework-free job tracker: de-duplicates by key, limits concurrency, supports cancellation. */
export class JobManager {
  private jobs = new Map<string, Job>(); private ctl = new Map<string, AbortController>(); private subs = new Set<() => void>();
  constructor(private max = 2) {}
  get(key: string) { return this.jobs.get(key); }
  activeCount() { return this.ctl.size; }
  subscribe(fn: () => void) { this.subs.add(fn); return () => { this.subs.delete(fn); }; }
  private set(key: string, j: Job) { this.jobs.set(key, j); this.subs.forEach((f) => f()); }
  start(key: string, run: Runner, onDone?: (r: Result) => void): "started" | "duplicate" | "busy" {
    if (this.ctl.has(key)) return "duplicate";
    if (this.ctl.size >= this.max) return "busy";
    const ac = new AbortController(); this.ctl.set(key, ac); this.set(key, { stage: "running", pct: 0, label: "Starting" });
    run({ signal: ac.signal, onProgress: (p) => { if (!ac.signal.aborted) this.set(key, { stage: "running", pct: p.pct, label: LABEL[p.stage] }); } }).then(
      (r) => { if (ac.signal.aborted) return; this.ctl.delete(key); this.set(key, { stage: "done", pct: 100, label: "Done", filename: r.filename, note: r.note }); onDone?.(r); },
      (e) => { if (ac.signal.aborted) return; this.ctl.delete(key); this.set(key, { stage: "error", pct: 0, label: "Failed", error: e?.message ?? "Download failed.", code: e?.code }); });
    return "started";
  }
  cancel(key: string) { const c = this.ctl.get(key); if (!c) return; c.abort(); this.ctl.delete(key); this.set(key, { stage: "cancelled", pct: 0, label: "Cancelled" }); }
}
