"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { JobManager, type Job } from "@/lib/audio/jobs";
import { runDownload } from "@/lib/audio/pipeline";
import { useLocal } from "@/lib/store";
import type { VerifiedTrack } from "@/lib/types";
export type Saved = { key: string; filename: string; title: string; artist?: string; at: number; converted: boolean };
type Ctx = { job: (key: string) => Job | undefined; start: (t: VerifiedTrack) => "started" | "duplicate" | "busy"; cancel: (key: string) => void; saved: Saved[]; has: (key: string) => boolean; removeSaved: (key: string) => void; clearSaved: () => void };
const C = createContext<Ctx | null>(null);
export const useDl = () => { const c = useContext(C); if (!c) throw new Error("DownloadsProvider missing"); return c; };

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.rel = "noopener";
  if ("download" in a) { a.download = filename; document.body.appendChild(a); a.click(); a.remove(); } else window.open(url, "_blank"); // very old iOS
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
export function DownloadsProvider({ quality, children }: { quality: string; children: React.ReactNode }) {
  const mgr = useRef<JobManager | null>(null); if (!mgr.current) mgr.current = new JobManager(2);
  const [ver, setVer] = useState(0);
  useEffect(() => mgr.current!.subscribe(() => setVer((n) => n + 1)), []);
  const [saved, setSaved] = useLocal<Saved[]>("murix:downloads", []);
  const q = useRef(quality); q.current = quality;
  useEffect(() => {
    if (!mgr.current!.activeCount()) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    addEventListener("beforeunload", h); return () => removeEventListener("beforeunload", h);
  }, [ver]);
  const start = useCallback((t: VerifiedTrack) => mgr.current!.start(t.fileUrl, (o) => runDownload(t, { ...o, quality: Number(q.current) || 192 }), (r) => {
    saveBlob(r.blob, r.filename);
    setSaved((p) => [{ key: t.fileUrl, filename: r.filename, title: t.title, artist: t.artist, at: Date.now(), converted: r.converted }, ...p.filter((x) => x.key !== t.fileUrl)].slice(0, 50));
  }), [setSaved]);
  const value = useMemo<Ctx>(() => ({
    job: (k) => mgr.current!.get(k), start, cancel: (k) => mgr.current!.cancel(k), saved, has: (k) => saved.some((x) => x.key === k),
    removeSaved: (k) => setSaved((p) => p.filter((x) => x.key !== k)), clearSaved: () => setSaved([]),
  }), [ver, start, saved, setSaved]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
