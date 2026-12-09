"use client";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Arrow, Chip, Library, Lock, Note, Shield, Tag } from "./Icons";
import { btnGhost, Eyebrow } from "./ui";
import Waveform from "./Waveform";
function Reveal({ children, i = 0, className = "" }: { children: ReactNode; i?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null), [on, setOn] = useState(false);
  useEffect(() => { const el = ref.current; if (!el || !("IntersectionObserver" in window)) return setOn(true); const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { rootMargin: "0px 0px -8% 0px" }); io.observe(el); return () => io.disconnect(); }, []);
  return <div ref={ref} style={{ "--i": i } as CSSProperties} className={`${on ? "rise" : "opacity-0"} ${className}`}>{children}</div>;
}
const STEPS = [
  ["01", "Paste or search", "Drop in a Spotify link or search by name. Spotify is read for public details only. MURIX never touches protected streams."],
  ["02", "Matched and verified", "Free catalogs are searched in parallel and every file is checked live before it is ever shown to you."],
  ["03", "Saved, tagged", "Your browser downloads the file, converts it when the license allows and writes title, artist, license and cover tags."],
];
export default function Landing({ onGenre, onLibrary }: { onGenre: (g: string) => void; onLibrary: () => void }) {
  return (
    <div className="mt-28 space-y-28 sm:mt-36 sm:space-y-36">
      <section aria-labelledby="how">
        <Reveal><Eyebrow>How it works</Eyebrow><h2 id="how" className="display mt-4 max-w-2xl text-balance text-4xl sm:text-5xl">From link to library in three quiet steps.</h2></Reveal>
        <ol className="mt-12 grid gap-px overflow-hidden rounded-[28px] border border-line bg-line md:grid-cols-3">
          {STEPS.map(([n, t, d], i) => <Reveal key={n} i={i} className="bg-surface p-7 sm:p-9"><li className="list-none"><span className="font-mono text-sm text-acctext">{n}</span><h3 className="display mt-10 text-2xl">{t}</h3><p className="mt-3 text-sm leading-relaxed text-ink2">{d}</p></li></Reveal>)}
        </ol>
      </section>

      <section aria-labelledby="why">
        <Reveal><Eyebrow>Built on consent</Eyebrow><h2 id="why" className="display mt-4 max-w-2xl text-balance text-4xl sm:text-5xl">Premium tooling. Zero shortcuts.</h2></Reveal>
        <div className="mt-12 grid gap-3 md:grid-cols-3">
          <Reveal className="md:col-span-2"><div className="group relative h-full overflow-hidden rounded-[28px] border border-line bg-surface/80 p-7 sm:p-9">
            <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent/10 blur-3xl" />
            <Shield size={26} className="text-acctext" /><h3 className="display mt-8 text-3xl">Licensing first.</h3>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-ink2">Only Creative Commons and public-domain music is offered. Every track shows its license and files that forbid changes are saved byte-for-byte untouched.</p>
            <div className="mt-8 flex flex-wrap gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink2">{["CC0", "CC BY 4.0", "CC BY-SA", "CC BY-NC", "Public domain"].map((l) => <span key={l} className="rounded-full border border-line2 px-3 py-1.5">{l}</span>)}</div>
            <div className="mt-8 opacity-90"><Waveform seed="murix-licensing" progress={64} bars={72} /></div>
          </div></Reveal>
          <Reveal i={1}><div className="h-full rounded-[28px] border border-line bg-surface/80 p-7 sm:p-9"><Chip size={26} className="text-acctext" /><h3 className="display mt-8 text-2xl">Runs in your browser.</h3><p className="mt-3 text-sm leading-relaxed text-ink2">Downloading, MP3 conversion and tagging happen on your device. Nothing is uploaded, nothing is stored.</p></div></Reveal>
          <Reveal i={2}><div className="h-full rounded-[28px] border border-line bg-surface/80 p-7 sm:p-9"><Tag size={26} className="text-acctext" /><h3 className="display mt-8 text-2xl">Tagged properly.</h3>
            <dl className="mt-5 space-y-2 font-mono text-[11px] text-ink2">{[["TITLE", "Sunrise"], ["ARTIST", "Free Artist"], ["LICENSE", "CC BY 4.0"], ["COVER", "embedded"]].map(([k, v]) => <div key={k} className="flex justify-between border-b border-line pb-2"><dt className="text-mute">{k}</dt><dd>{v}</dd></div>)}</dl></div></Reveal>
          <Reveal i={3} className="md:col-span-2"><div className="flex h-full flex-col justify-between gap-8 rounded-[28px] border border-line bg-surface/80 p-7 sm:flex-row sm:items-end sm:p-9">
            <div><Lock size={26} className="text-acctext" /><h3 className="display mt-8 text-2xl">No account. No tracking.</h3><p className="mt-3 max-w-md text-sm leading-relaxed text-ink2">Favorites, history and preferences stay in this browser. You can erase them any time from Settings.</p></div>
            <button onClick={onLibrary} className={btnGhost}><Library size={17} />Open library<Arrow size={16} /></button>
          </div></Reveal>
        </div>
      </section>

      <Reveal><section aria-labelledby="src" className="rounded-[28px] border border-line bg-surface/60 p-7 text-center sm:p-12">
        <Eyebrow>Open catalogs</Eyebrow><h2 id="src" className="display mx-auto mt-4 max-w-xl text-balance text-3xl sm:text-4xl">Searching where free music actually lives.</h2>
        <div className="mt-8 flex flex-wrap justify-center gap-2 font-mono text-xs uppercase tracking-[0.12em] text-ink2">{["Openverse", "Internet Archive", "Jamendo", "Spotify · metadata only"].map((s) => <span key={s} className="rounded-full border border-line2 px-4 py-2">{s}</span>)}</div>
        <div className="mt-8 flex flex-wrap justify-center gap-2">{["Ambient", "Lo-fi", "Piano", "Cinematic"].map((g) => <button key={g} onClick={() => { onGenre(g); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line px-4 text-sm text-ink2 transition hover:border-accent/50 hover:bg-accent/10 hover:text-ink"><Note size={15} />{g}</button>)}</div>
      </section></Reveal>
    </div>
  );
}
