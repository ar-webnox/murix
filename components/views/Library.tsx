"use client";
import { useState } from "react";
import { useDl } from "../DownloadsProvider";
import Cover from "../Cover";
import { Arrow, Close, Copy, Download, Library as LibIcon, Star } from "../Icons";
import type { Entry } from "../types";
import { btnGhost, btnPrimary, Empty, iconBtn, PageTitle, Tabs } from "../ui";
type Tab = "favorites" | "recent" | "downloads";
type Props = { items: Entry[]; toggleFav: (id: string) => void; remove: (id: string) => void; clearRecent: () => void; open: (url: string) => void; goDiscover: () => void };
export default function Library({ items, toggleFav, remove, clearRecent, open, goDiscover }: Props) {
  const dl = useDl(), [tab, setTab] = useState<Tab>("favorites"), [copied, setCopied] = useState("");
  const favs = items.filter((x) => x.fav);
  const list = tab === "favorites" ? favs : items;
  const cta = <button onClick={goDiscover} className={btnPrimary}>Go discover<Arrow size={16} /></button>;
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle eyebrow="On this device" title="Library" />
      <div className="rise mt-8 flex flex-wrap items-center justify-between gap-3" style={{ "--i": 1 } as React.CSSProperties}>
        <Tabs label="Library sections" value={tab} onChange={setTab} options={[{ id: "favorites", label: "Favorites", count: favs.length }, { id: "recent", label: "Recent", count: items.length }, { id: "downloads", label: "Downloads", count: dl.saved.length }]} />
        {tab === "recent" && items.length > 0 && <button onClick={clearRecent} className={btnGhost}>Clear (keeps favorites)</button>}
        {tab === "downloads" && dl.saved.length > 0 && <button onClick={dl.clearSaved} className={btnGhost}>Clear list</button>}
      </div>
      <div role="tabpanel" className="mt-6 space-y-2.5">
        {tab !== "downloads" && list.length === 0 && <Empty icon={tab === "favorites" ? <Star size={22} /> : <LibIcon size={22} />} title={tab === "favorites" ? "No favorites yet" : "Nothing here yet"} text={tab === "favorites" ? "Tap the star on a resolved link to keep it here." : "Links you check will appear here so you can pick them up again."} action={cta} />}
        {tab !== "downloads" && list.map((x, i) => (
          <div key={x.id} style={{ "--i": i } as React.CSSProperties} className="rise card-hover flex items-center gap-3 rounded-2xl border border-line bg-surface/80 p-3 sm:gap-4 sm:p-4">
            <Cover seed={x.id} className="h-14 w-14" />
            <div className="min-w-0 flex-1"><p className="truncate font-medium">{x.title ?? `${x.kind} · ${x.id}`}</p><p className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.1em] text-mute">{x.kind} · {new Date(x.at).toLocaleDateString()}</p></div>
            <button onClick={() => open(x.url)} className={`${btnGhost} hidden sm:inline-flex`}>Open<Arrow size={15} /></button>
            <button onClick={() => open(x.url)} className={`${iconBtn} sm:hidden`} aria-label="Open in Discover"><Arrow size={17} /></button>
            <button className={iconBtn} aria-label="Copy link" onClick={async () => { try { await navigator.clipboard.writeText(x.url); setCopied(x.id); setTimeout(() => setCopied(""), 1500); } catch {} }}>{copied === x.id ? <span className="font-mono text-[10px] text-acctext">OK</span> : <Copy size={17} />}</button>
            <button className={`${iconBtn} ${x.fav ? "!border-accent/50 !bg-accent/10 !text-acctext" : ""}`} aria-pressed={x.fav} aria-label="Toggle favorite" onClick={() => toggleFav(x.id)}><Star size={17} fill={x.fav ? "currentColor" : "none"} /></button>
            <button className={iconBtn} aria-label="Remove" onClick={() => remove(x.id)}><Close size={17} /></button>
          </div>
        ))}
        {tab === "downloads" && dl.saved.length === 0 && <Empty icon={<Download size={22} />} title="No downloads yet" text="Files you save from MURIX are listed here with their final file names." action={cta} />}
        {tab === "downloads" && dl.saved.map((x, i) => (
          <div key={x.key} style={{ "--i": i } as React.CSSProperties} className="rise flex items-center gap-4 rounded-2xl border border-line bg-surface/80 p-4">
            <Cover seed={x.key} className="h-14 w-14" />
            <div className="min-w-0 flex-1"><p className="truncate font-medium">{x.filename}</p><p className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.1em] text-mute">{new Date(x.at).toLocaleString()}{x.converted ? " · converted to MP3" : ""}</p></div>
            <button className={iconBtn} aria-label="Remove from list" onClick={() => dl.removeSaved(x.key)}><Close size={17} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
