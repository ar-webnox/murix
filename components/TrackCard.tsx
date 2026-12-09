"use client";
import { useState, type CSSProperties } from "react";
import { policy } from "@/lib/audio/policy";
import type { VerifiedTrack } from "@/lib/types";
import Cover from "./Cover";
import { useDl } from "./DownloadsProvider";
import { Check, Close, Download, External } from "./Icons";
import { btnGhost, btnPrimary } from "./ui";
import Waveform from "./Waveform";
const fmt = (s?: number) => { if (!s) return ""; const t = Math.round(s); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
const BADGE = { exact: "Verified match", similar: "Possible match", alternative: "Different recording" } as const;
export default function TrackCard({ t, index = 0 }: { t: VerifiedTrack; index?: number }) {
  const dl = useDl(), job = dl.job(t.fileUrl), [msg, setMsg] = useState("");
  const running = job?.stage === "running", pol = policy(t.license), v = t.verdict, strong = v === "exact";
  const start = () => { const r = dl.start(t); setMsg(r === "busy" ? "Two downloads are already running. Wait for one to finish." : r === "duplicate" ? "This track is already downloading." : ""); };
  const label = job?.stage === "error" ? "Retry" : dl.has(t.fileUrl) ? "Download again" : "Download";
  const pill = strong ? "border-accent/40 bg-accent/10 text-acctext" : v === "similar" ? "border-line2 bg-ink/5 text-ink" : "border-line text-mute";
  return (
    <article data-track={t.id} style={{ "--i": index } as CSSProperties} className={`rise group card-hover relative overflow-hidden rounded-3xl border bg-surface/80 p-4 backdrop-blur-sm sm:p-5 ${strong ? "border-accent/40 shadow-[0_0_0_1px_rgb(var(--accent)/.12),0_36px_70px_-34px_rgb(var(--accent)/.4)]" : "border-line"}`}>
      {strong && <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-accent/15 blur-3xl" />}
      <div className="relative flex gap-4">
        <Cover src={t.artworkUrl} seed={t.id} className="h-[76px] w-[76px] sm:h-24 sm:w-24" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] ${pill}`}><i className={`led ${strong ? "" : "off"}`} style={{ width: 6, height: 6 }} />{v ? BADGE[v] : "Verified file"}</span>
            {!pol.modify && <span title={pol.reason} className="rounded-full border border-line px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-mute">Saved as-is</span>}
          </div>
          <h3 className="display mt-2 line-clamp-2 text-xl leading-[1.05] sm:text-[1.4rem]">{t.title}</h3>
          <p className="mt-1 truncate text-sm text-ink2">{t.artist ?? "Unknown artist"}</p>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-mute">
            {t.durationSec ? <span>{fmt(t.durationSec)}</span> : null}
            {t.licenseUrl ? <a className="inline-flex items-center gap-1 text-ink2 underline decoration-line2 underline-offset-2 hover:text-ink" href={t.licenseUrl} target="_blank" rel="noopener noreferrer">{t.license}<External size={11} /></a> : <span>{t.license}</span>}
            <span>via {t.landingUrl ? <a className="underline decoration-line2 underline-offset-2 hover:text-ink" href={t.landingUrl} target="_blank" rel="noopener noreferrer">{t.sourceName}</a> : t.sourceName}</span>
          </p>
        </div>
      </div>
      <div className="relative mt-4 flex items-center gap-3 sm:gap-4">
        <div className="min-w-0 flex-1" {...(running ? { role: "progressbar", "aria-label": job.label, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": job.pct } : {})}>
          <Waveform seed={t.id} progress={running ? job.pct : job?.stage === "done" ? 100 : 0} />
          {running && <p className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-acctext">{job.label} · {job.pct}%</p>}
        </div>
        {running ? <button onClick={() => dl.cancel(t.fileUrl)} className={btnGhost}><Close size={16} />Cancel</button>
          : <button onClick={start} className={btnPrimary}><Download size={17} />{label}</button>}
      </div>
      <div aria-live="polite" className="text-xs">
        {job?.stage === "done" && <p className="relative mt-3 flex items-start gap-2 text-ink2"><Check size={15} className="mt-px shrink-0 text-acctext" /><span>Saved <b className="text-ink">{job.filename}</b>. {job.note}</span></p>}
        {job?.stage === "cancelled" && <p className="relative mt-3 text-mute">Download cancelled.</p>}
        {job?.stage === "error" && <p role="alert" className="relative mt-3 text-danger">{job.error} <a className="underline" href={t.fileUrl} target="_blank" rel="noopener noreferrer">Open the original file</a></p>}
        {msg && <p className="relative mt-3 text-mute">{msg}</p>}
      </div>
    </article>
  );
}
