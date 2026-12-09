"use client";
import { useEffect, useState } from "react";
import { Mark } from "../Brand";
import { PageTitle, Tabs } from "../ui";
type Tab = "faq" | "sources" | "privacy" | "about";
const FAQ: [string, string][] = [
  ["Can MURIX download any Spotify song?", "No. Spotify streams are protected and MURIX never extracts them. A Spotify link is only used to identify a track; downloads come from separate, legitimately free and licensed sources and only when one is verified."],
  ["Why does a track show no download?", "A Download button appears only for files MURIX just verified in a free, licensed catalog. Most commercial songs aren't offered under free licenses, so MURIX shows similar free tracks instead, clearly labelled."],
  ["How are downloads made?", "Your browser downloads the file, converts it to MP3 when needed and adds title, artist, license and cover art tags where the license allows. Files that forbid changes are saved untouched. If a source blocks direct browser access, the file is routed through MURIX's server without being stored."],
  ["Does it cost anything?", "No paid APIs, databases or subscriptions are required and it is designed for free hosting."],
];
const SOURCES = [["Openverse", "No key", "Aggregated Creative Commons audio. Anonymous use is rate limited by Openverse."], ["Internet Archive", "No key", "Only items with a Creative Commons or public-domain license."], ["Jamendo", "Optional key", "CC-licensed music. Free API keys are for non-commercial use."], ["Spotify", "Metadata only", "Title, artist, duration and artwork. No audio is ever requested."]];
export default function Help({ initial }: { initial?: string }) {
  const [tab, setTab] = useState<Tab>("faq");
  useEffect(() => { if (initial && ["faq", "sources", "privacy", "about"].includes(initial)) setTab(initial as Tab); }, [initial]);
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle eyebrow="Support" title="Help" />
      <div className="rise mt-8" style={{ "--i": 1 } as React.CSSProperties}><Tabs label="Help sections" value={tab} onChange={setTab} options={[{ id: "faq", label: "FAQ" }, { id: "sources", label: "Sources" }, { id: "privacy", label: "Privacy" }, { id: "about", label: "About" }]} /></div>
      <div role="tabpanel" className="mt-6 space-y-2.5">
        {tab === "faq" && FAQ.map(([q, a], i) => <details key={q} style={{ "--i": i } as React.CSSProperties} className="rise group rounded-2xl border border-line bg-surface/80 px-5 open:border-line2"><summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">{q}<span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line2 text-acctext transition group-open:rotate-45">+</span></summary><p className="pb-5 text-sm leading-relaxed text-ink2">{a}</p></details>)}
        {tab === "sources" && SOURCES.map(([n, k, d], i) => <div key={n} style={{ "--i": i } as React.CSSProperties} className="rise flex items-start justify-between gap-4 rounded-2xl border border-line bg-surface/80 p-5"><div><p className="display text-xl">{n}</p><p className="mt-1 text-sm text-ink2">{d}</p></div><span className="shrink-0 rounded-full border border-line2 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-ink2">{k}</span></div>)}
        {tab === "privacy" && <div className="rise rounded-3xl border border-line bg-surface/80 p-6 text-sm leading-relaxed text-ink2 sm:p-8"><p>Links are validated in your browser, then the link or search text is sent to MURIX’s API, which asks Spotify for public details and the free catalogs for matches.</p><p className="mt-4">Downloads, conversion and tagging happen in your browser; if a source blocks direct access the file is streamed through MURIX’s server and never stored. No accounts or trackers exist.</p><p className="mt-4">Preferences, history and favorites stay in your browser’s local storage and can be erased in Settings.</p></div>}
        {tab === "about" && <div className="rise rounded-3xl border border-line bg-surface/80 p-6 sm:p-8"><Mark size={52} /><p className="display mt-6 text-3xl">Music, without the grey areas.</p><p className="mt-3 max-w-xl text-sm leading-relaxed text-ink2">MURIX helps you discover music and find lawful, free downloads. It respects licenses and platform terms over catalog size and says so plainly when a track isn’t available.</p></div>}
      </div>
    </div>
  );
}
