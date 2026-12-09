"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { peaks } from "@/lib/seed";
/** Decorative per-track waveform. Bar count adapts to its width (~5px per bar). During a download it fills with lime as a progress meter. */
export default function Waveform({ seed, progress = 0, bars }: { seed: string; progress?: number; bars?: number }) {
  const ref = useRef<HTMLDivElement>(null), [auto, setAuto] = useState(52), n = bars ?? auto;
  useEffect(() => {
    const el = ref.current; if (!el || bars || !("ResizeObserver" in window)) return;
    const ro = new ResizeObserver(([e]) => setAuto(Math.max(32, Math.min(160, Math.floor(e.contentRect.width / 5)))));
    ro.observe(el); return () => ro.disconnect();
  }, [bars]);
  const h = useMemo(() => peaks(seed, n), [seed, n]);
  return <div ref={ref} className="wf" aria-hidden>{h.map((v, i) => <i key={i} className={(i + 1) / n <= progress / 100 ? "on" : ""} style={{ height: `${v}%` }} />)}</div>;
}
