"use client";
import { useCallback, useEffect, useState } from "react";
import { Logo } from "./Brand";
import { DownloadsProvider } from "./DownloadsProvider";
import Footer from "./Footer";
import { Compass, Help as HelpIcon, Library as LibraryIcon, Monitor, Moon, Sliders, Sun } from "./Icons";
import type { Entry, Prefs, View } from "./types";
import { iconBtn } from "./ui";
import Discover from "./views/Discover";
import Help from "./views/Help";
import Library from "./views/Library";
import Settings from "./views/Settings";
import { useLocal } from "@/lib/store";

const NAV: { id: View; label: string; Icon: typeof Compass }[] = [{ id: "discover", label: "Discover", Icon: Compass }, { id: "library", label: "Library", Icon: LibraryIcon }, { id: "settings", label: "Settings", Icon: Sliders }, { id: "help", label: "Help", Icon: HelpIcon }];
const VIEWS = NAV.map((n) => n.id) as string[];
const parse = (h: string): { view: View; sub?: string } => { const [v, sub] = h.replace(/^#\/?/, "").split("/"); return VIEWS.includes(v) ? { view: v as View, sub } : { view: "discover" }; };
const NEXT: Record<Prefs["theme"], Prefs["theme"]> = { dark: "light", light: "system", system: "dark" };

export default function App() {
  const [route, setRoute] = useState<{ view: View; sub?: string }>({ view: "discover" });
  const [prefs, setPrefs] = useLocal<Prefs>("murix:prefs", { theme: "dark", quality: "320" });
  const [items, setItems] = useLocal<Entry[]>("murix:history", []);
  const [pending, setPending] = useState<{ q: string; n: number } | null>(null);
  const { view } = route;

  useEffect(() => { let last = ""; const f = () => { const r = parse(location.hash); setRoute(r); if (last && last !== r.view) window.scrollTo({ top: 0 }); last = r.view; }; f(); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  useEffect(() => { document.title = view === "discover" ? "MURIX – Your Music. One Link Away." : `${NAV.find((n) => n.id === view)!.label} · MURIX`; }, [view]);
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: light)");
    const apply = () => { document.documentElement.dataset.theme = prefs.theme === "system" ? (mq.matches ? "light" : "dark") : prefs.theme; };
    apply(); mq.addEventListener("change", apply); return () => mq.removeEventListener("change", apply);
  }, [prefs.theme]);

  const go = useCallback((v: View, sub?: string) => { location.hash = `#${v}${sub ? `/${sub}` : ""}`; window.scrollTo({ top: 0 }); }, []);
  const add = (e: Omit<Entry, "at" | "fav">) => setItems((p) => [{ ...e, at: Date.now(), fav: p.find((x) => x.id === e.id)?.fav ?? false, title: p.find((x) => x.id === e.id)?.title }, ...p.filter((x) => x.id !== e.id)].slice(0, 100));
  const toggleFav = (id: string) => setItems((p) => p.map((x) => (x.id === id ? { ...x, fav: !x.fav } : x)));
  const remove = (id: string) => setItems((p) => p.filter((x) => x.id !== id));
  const label = (id: string, title: string) => setItems((p) => p.map((x) => (x.id === id ? { ...x, title } : x)));
  const open = (url: string) => { setPending({ q: url, n: Date.now() }); go("discover"); };
  const ThemeIcon = prefs.theme === "dark" ? Moon : prefs.theme === "light" ? Sun : Monitor;

  return (
    <DownloadsProvider quality={prefs.quality}>
      <div className="atmos" aria-hidden /><div className="grain" aria-hidden />
      <header className="glass sticky top-0 z-40 border-b border-line pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-16 max-w-page items-center justify-between gap-4 px-5 sm:px-8">
          <a href="#discover" onClick={(e) => { e.preventDefault(); go("discover"); }} aria-label="MURIX home" className="inline-flex min-h-[44px] items-center"><Logo /></a>
          <nav aria-label="Main" className="hidden items-center gap-1 rounded-full border border-line bg-bg2/60 p-1 md:flex">
            {NAV.map(({ id, label: l, Icon }) => <a key={id} href={`#${id}`} onClick={(e) => { e.preventDefault(); go(id); }} aria-current={view === id ? "page" : undefined} className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-sm font-medium transition duration-200 ${view === id ? "bg-raised text-ink ring-1 ring-line2 shadow-[0_6px_18px_-8px_rgb(0_0_0/.6)]" : "text-mute hover:text-ink"}`}><Icon size={16} className={view === id ? "text-acctext" : ""} />{l}</a>)}
          </nav>
          <button onClick={() => setPrefs({ ...prefs, theme: NEXT[prefs.theme] })} className={iconBtn} aria-label={`Theme: ${prefs.theme}. Switch to ${NEXT[prefs.theme]}`} title={`Theme: ${prefs.theme}`}><ThemeIcon size={18} /></button>
        </div>
      </header>
      <main className="mx-auto max-w-page px-5 pb-8 pt-8 sm:px-8 sm:pt-12">
        <div hidden={view !== "discover"}><Discover add={add} items={items} go={go} toggleFav={toggleFav} label={label} pending={pending} /></div>
        {view === "library" && <Library items={items} toggleFav={toggleFav} remove={remove} clearRecent={() => setItems((p) => p.filter((x) => x.fav))} open={open} goDiscover={() => go("discover")} />}
        {view === "settings" && <Settings prefs={prefs} setPrefs={setPrefs} clearAll={() => setItems([])} />}
        {view === "help" && <Help initial={route.sub} />}
      </main>
      <Footer go={go} />
      <nav aria-label="Mobile" className="glass fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line pb-[env(safe-area-inset-bottom)] md:hidden">
        {NAV.map(({ id, label: l, Icon }) => <a key={id} href={`#${id}`} onClick={(e) => { e.preventDefault(); go(id); }} aria-current={view === id ? "page" : undefined} className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition ${view === id ? "text-acctext" : "text-mute"}`}>{view === id && <i className="pop absolute top-0 h-0.5 w-8 rounded-full bg-accent" />}<Icon size={21} />{l}</a>)}
      </nav>
    </DownloadsProvider>
  );
}
