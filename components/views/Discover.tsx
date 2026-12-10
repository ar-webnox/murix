"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { resolveLink, searchCatalog } from "@/lib/catalog";
import { detectMode, normalizeLink } from "@/lib/omnibar";
import type { ResolveResult, VerifiedTrack } from "@/lib/types";
import { parseLink } from "@/lib/url";
import Cover from "../Cover";
import { Arrow, Close, Compass, LinkIcon, Paste, Search, Star } from "../Icons";
import Landing from "../Landing";
import TrackCard from "../TrackCard";
import type { Entry } from "../types";
import { btnGhost, btnPrimary, Eyebrow, iconBtn } from "../ui";

const GENRES = ["Ambient", "Lo-fi", "Piano", "Cinematic", "Jazz", "Electronic", "Acoustic", "Classical"];
type Out =
  | { kind: "idle" } | { kind: "loading"; mode: "link" | "search" }
  | { kind: "link"; res: ResolveResult } | { kind: "search"; query: string; results: VerifiedTrack[]; note: string }
  | { kind: "empty"; query: string; note: string } | { kind: "error"; mode: "link" | "search"; msg: string };
type Props = { add: (e: Omit<Entry, "at" | "fav">) => void; items: Entry[]; go: (v: "library") => void; toggleFav: (id: string) => void; label: (id: string, t: string) => void; pending: { q: string; n: number } | null };

export default function Discover({ add, items, go, toggleFav, label, pending }: Props) {
  const [q, setQ] = useState(""), [err, setErr] = useState(""), [out, setOut] = useState<Out>({ kind: "idle" });
  const [cur, setCur] = useState<{ id: string; fav: boolean } | null>(null);
  const job = useRef<AbortController | null>(null), input = useRef<HTMLInputElement>(null), sec = useRef<HTMLElement>(null), seen = useRef(0);
  const mode = detectMode(q);
  const begin = () => { job.current?.abort(); const c = new AbortController(); job.current = c; return c; };
  useEffect(() => { if (out.kind === "loading") sec.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }, [out.kind]);

  const analyse = async (value = q) => {
    const p = parseLink(normalizeLink(value));
    if (!p.ok) { setErr(p.reason); setOut({ kind: "idle" }); setCur(null); return; }
    const c = begin(); setErr(""); setOut({ kind: "loading", mode: "link" });
    if (!p.short) { add({ id: p.id, kind: p.kind, url: p.url }); setCur({ id: p.id, fav: items.find((x) => x.id === p.id)?.fav ?? false }); }
    try {
      const r = await resolveLink(p.url, c.signal); if (c.signal.aborted) return;
      if (p.short) { add({ id: r.meta.id, kind: r.meta.kind, url: r.meta.url }); setCur({ id: r.meta.id, fav: items.find((x) => x.id === r.meta.id)?.fav ?? false }); }
      setOut({ kind: "link", res: r }); label(r.meta.id, r.meta.artist ? `${r.meta.title} – ${r.meta.artist}` : r.meta.title);
    } catch (e) { if (!c.signal.aborted) setOut({ kind: "error", mode: "link", msg: e instanceof Error ? e.message : "Something went wrong." }); }
  };
  const search = async (value = q) => {
    const t = value.trim();
    if (t.length < 2) { setErr("Type at least 2 characters to search."); return; }
    const c = begin(); setErr(""); setCur(null); setOut({ kind: "loading", mode: "search" });
    try {
      const r = await searchCatalog(t, c.signal); if (c.signal.aborted) return;
      const bad = r.sources.filter((s) => !s.ok).map((s) => s.name), note = bad.length ? `${bad.join(", ")} didn’t respond, so results may be incomplete.` : "";
      setOut(r.results.length ? { kind: "search", query: t, results: r.results, note } : { kind: "empty", query: t, note });
    } catch (e) { if (!c.signal.aborted) setOut({ kind: "error", mode: "search", msg: e instanceof Error ? e.message : "Search failed." }); }
  };
  const submit = (e?: React.FormEvent) => { e?.preventDefault(); if (!mode) { setErr("Paste a Spotify link or type something to search."); input.current?.focus(); return; } mode === "link" ? analyse() : search(); };
  const reset = () => { job.current?.abort(); setQ(""); setErr(""); setOut({ kind: "idle" }); setCur(null); input.current?.focus(); };
  const paste = async () => { try { const t = await navigator.clipboard.readText(); setQ(t); setErr(""); if (detectMode(t) === "link") analyse(t); } catch { setErr("Clipboard access was blocked. Paste with Ctrl/Cmd+V instead."); } };
  const quick = (text: string, run: "link" | "search") => { setQ(text); run === "link" ? analyse(text) : search(text); };
  useEffect(() => { if (pending && pending.n !== seen.current) { seen.current = pending.n; setQ(pending.q); analyse(pending.q); } }, [pending]); // eslint-disable-line react-hooks/exhaustive-deps

  const readout = mode === "link" ? "Spotify link detected" : mode === "search" ? "Searching free, open catalogs" : "Paste a Spotify link or search";
  const busy = out.kind === "loading";
  return (
    <div>
      <section className="relative mx-auto max-w-3xl pt-8 text-center sm:pt-16">
        <div className="rise"><Eyebrow led>Free · Licensed · Verified</Eyebrow></div>
        <h1 className="hero-title display rise mt-6" style={{ "--i": 1 } as React.CSSProperties}>Your Music.<br /><span className="text-acctext">One Link Away.</span></h1>
        <p className="rise mx-auto mt-6 max-w-xl text-balance text-base text-ink2 sm:text-lg" style={{ "--i": 2 } as React.CSSProperties}>Paste a link or search. MURIX finds openly licensed matches, then saves them as clean, tagged MP3 – entirely in your browser.</p>
        <form onSubmit={submit} role="search" className="omni glass rise relative mt-9 flex flex-col gap-2 rounded-[28px] border border-line2 p-2 text-left shadow-[0_30px_80px_-40px_rgb(0_0_0/.8)] sm:flex-row sm:items-center" style={{ "--i": 3 } as React.CSSProperties}>
          <div className="flex min-w-0 flex-1 items-center gap-3 pl-4">
            <span key={mode ?? "idle"} className="pop shrink-0 text-acctext">{mode === "search" ? <Search size={22} /> : <LinkIcon size={22} />}</span>
            <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); if (err) setErr(""); }} placeholder="Paste a link or search free music…" aria-label="Paste a link or search free music" aria-invalid={!!err} maxLength={300} autoComplete="off" autoCapitalize="off" spellCheck={false} enterKeyHint="search" className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-mute sm:text-lg" />
          </div>
          <div className="flex items-center gap-2 pb-1 pl-2 pr-1 sm:pb-0 sm:pl-0">
            {q ? <button type="button" onClick={reset} className={iconBtn} aria-label="Clear"><Close size={18} /></button> : <button type="button" onClick={paste} className={btnGhost}><Paste size={17} />Paste</button>}
            <button type="submit" disabled={busy} className={`${btnPrimary} h-12 flex-1 px-6 sm:flex-none`}>{busy ? <span className="eqload" aria-hidden>{[0, 1, 2, 3].map((i) => <i key={i} style={{ animationDelay: `${i * 0.12}s`, background: "rgb(var(--onaccent))" }} />)}</span> : <>{mode === "link" ? "Check link" : mode === "search" ? "Search" : "Find music"}<Arrow size={17} /></>}</button>
          </div>
        </form>
        <p aria-live="polite" className="eyebrow mt-4 justify-center"><i className={`led ${mode ? "" : "off"}`} />{readout}</p>
        {err && <p role="alert" className="mx-auto mt-3 max-w-xl text-sm text-danger">{err}</p>}
        <div className="rise mt-7 flex flex-wrap items-center justify-center gap-2" style={{ "--i": 4 } as React.CSSProperties}>
          {GENRES.map((g) => <button key={g} onClick={() => quick(g, "search")} className="min-h-[44px] rounded-full border border-line px-4 text-sm text-ink2 transition duration-200 hover:-translate-y-px hover:border-accent/50 hover:bg-accent/10 hover:text-ink">{g}</button>)}
        </div>
        {items.length > 0 && out.kind === "idle" && (
          <div className="rise mt-8" style={{ "--i": 5 } as React.CSSProperties}>
            <p className="eyebrow justify-center">Pick up where you left off</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {items.slice(0, 3).map((x) => <button key={x.id} onClick={() => quick(x.url, "link")} className="inline-flex min-h-[44px] max-w-[16rem] items-center gap-2 truncate rounded-full border border-line bg-surface/60 py-1.5 pl-1.5 pr-4 text-sm text-ink2 transition hover:border-line2 hover:text-ink"><Cover seed={x.id} className="h-8 w-8 !rounded-full" /><span className="truncate">{x.title ?? `${x.kind} · ${x.id.slice(0, 6)}`}</span></button>)}
            </div>
          </div>
        )}
      </section>

      <div className="mx-auto max-w-page">
        {out.kind !== "idle" && <section ref={sec} className="mt-12 scroll-mt-24" aria-live="polite" aria-busy={busy}>
          {out.kind === "loading" && <Scanning mode={out.mode} />}
          {out.kind === "error" && <Notice tone="error" title={out.mode === "link" ? "Couldn’t read that link" : "Couldn’t search"} text={out.msg} action={<button onClick={() => (out.mode === "link" ? analyse() : search())} className={btnGhost}>Try again</button>} />}
          {out.kind === "empty" && <Notice title="No free tracks found" text={`Nothing openly licensed matched “${out.query}”. Try fewer words or another spelling. Only verified, freely licensed files are listed.`} />}
          {out.kind === "search" && <>
            <div className="flex items-end justify-between"><h2 className="display text-2xl sm:text-3xl">Results for “{out.query}”</h2><span className="eyebrow">{out.results.length} verified</span></div>
            <div className="mt-5 grid gap-3 md:grid-cols-2">{out.results.map((t, i) => <TrackCard key={t.id} t={t} index={i} />)}</div>
            {out.note && <p className="mt-4 text-xs text-mute">{out.note}</p>}
          </>}
          {out.kind === "link" && <LinkResult res={out.res} cur={cur} onFav={() => { if (cur) { toggleFav(cur.id); setCur({ ...cur, fav: !cur.fav }); } }} retry={() => analyse()} />}
        </section>}
        <Landing onGenre={(g) => quick(g, "search")} onLibrary={() => go("library")} />
      </div>
    </div>
  );
}

function Scanning({ mode }: { mode: "link" | "search" }) {
  return (
    <div className="rise space-y-3">
      <div className="flex items-center gap-3"><span className="eqload" aria-hidden>{[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ animationDelay: `${i * 0.1}s` }} />)}</span><span className="eyebrow">{mode === "link" ? "Reading link · matching free catalogs" : "Searching free catalogs"}</span></div>
      <div className="scan" />
      <div className="grid gap-3 md:grid-cols-2">{[0, 1].map((i) => <div key={i} className="rounded-3xl border border-line bg-surface/60 p-5"><div className="flex gap-4"><div className="sk h-24 w-24" /><div className="flex-1 space-y-3 pt-1"><div className="sk h-5 w-1/3" /><div className="sk h-6 w-4/5" /><div className="sk h-4 w-1/2" /></div></div><div className="sk mt-5 h-9" /></div>)}</div>
    </div>
  );
}
function Notice({ title, text, action, tone }: { title: string; text: string; action?: ReactNode; tone?: "error" }) {
  return <div role={tone === "error" ? "alert" : undefined} className="rise flex flex-col items-start gap-4 rounded-3xl border border-line bg-surface/80 p-6 sm:flex-row sm:items-center sm:justify-between"><div><p className="display text-xl">{title}</p><p className={`mt-1.5 max-w-xl text-sm ${tone === "error" ? "text-danger" : "text-ink2"}`}>{text}</p></div>{action}</div>;
}
const STATUS = { available: "Available", possible: "Possible match", unavailable: "Not available for free", unsupported: "Link recognised" } as const;
function LinkResult({ res, cur, onFav, retry }: { res: ResolveResult; cur: { id: string; fav: boolean } | null; onFav: () => void; retry: () => void }) {
  const bad = res.sources.filter((s) => !s.ok).map((s) => s.name);
  return (
    <div className="space-y-5">
      <div className="rise relative overflow-hidden rounded-[28px] border border-line bg-surface/80 p-5 sm:p-6">
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-60"><div className="absolute -left-10 top-0 h-full w-1/2 bg-gradient-to-r from-accent/10 to-transparent" /></div>
        <div className="relative flex items-center gap-5">
          <Cover src={res.meta.artworkUrl} seed={res.meta.id} className="h-24 w-24 sm:h-32 sm:w-32" />
          <div className="min-w-0 flex-1">
            <p className="eyebrow"><i className="led" />Spotify · {res.meta.kind}</p>
            <h2 className="display mt-2 line-clamp-2 text-3xl leading-[1] sm:text-4xl">{res.meta.title}</h2>
            {res.meta.artist && <p className="mt-1.5 truncate text-ink2">{res.meta.artist}</p>}
          </div>
          {cur && <button onClick={onFav} aria-pressed={cur.fav} className={`${iconBtn} ${cur.fav ? "!border-accent/50 !bg-accent/10 !text-acctext" : ""}`} aria-label={cur.fav ? "Remove from favorites" : "Save to favorites"}><Star size={19} fill={cur.fav ? "currentColor" : "none"} /></button>}
        </div>
        <p className="relative mt-5 border-t border-line pt-4 text-sm"><b className={res.status === "available" ? "text-acctext" : ""}>{STATUS[res.status]}.</b> <span className="text-ink2">{res.message}</span></p>
        {res.meta.kind === "track" && !res.meta.artist && <p className="relative mt-2 text-xs text-mute">Spotify’s public link data includes the title but not the artist, so matches are shown as “possible” until you confirm them.</p>}
      </div>
      {res.matches.length > 0 && <div className={`grid gap-3 ${res.matches.length > 1 ? "md:grid-cols-2" : ""}`}>{res.matches.map((t, i) => <TrackCard key={t.id} t={t} index={i} />)}</div>}
      {res.alternatives.length > 0 && <><p className="eyebrow whitespace-normal pt-2"><Compass size={14} className="shrink-0" />Free alternatives · different recordings</p><div className="grid gap-3 md:grid-cols-2">{res.alternatives.map((t, i) => <TrackCard key={t.id} t={t} index={i} />)}</div></>}
      {bad.length > 0 && <p className="text-xs text-mute">{bad.join(", ")} didn’t respond, so results may be incomplete. <button className="inline-flex min-h-[44px] items-center underline" onClick={retry}>Retry</button></p>}
    </div>
  );
}
