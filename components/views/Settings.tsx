"use client";
import { useState } from "react";
import { Monitor, Moon, Sun, Trash } from "../Icons";
import type { Prefs } from "../types";
import { btnGhost, PageTitle, Segmented, panel } from "../ui";
const THEMES: { id: Prefs["theme"]; label: string; icon: React.ReactNode }[] = [{ id: "dark", label: "Graphite", icon: <Moon size={17} /> }, { id: "light", label: "Porcelain", icon: <Sun size={17} /> }, { id: "system", label: "System", icon: <Monitor size={17} /> }];
function Preview({ id }: { id: Prefs["theme"] }) {
  const mini = (t: string) => <div className={`${t} flex h-full flex-1 flex-col gap-1.5 bg-bg p-3`}><i className="block h-1.5 w-8 rounded bg-accent" /><i className="block h-2 w-16 rounded bg-ink/80" /><i className="block h-1.5 w-12 rounded bg-ink/25" /><i className="mt-auto block h-4 w-full rounded-md border border-ink/10 bg-surface" /></div>;
  return <div className="flex h-24 overflow-hidden rounded-xl border border-line2">{id === "system" ? <>{mini("theme-dark")}{mini("theme-light")}</> : mini(id === "dark" ? "theme-dark" : "theme-light")}</div>;
}
export default function Settings({ prefs, setPrefs, clearAll }: { prefs: Prefs; setPrefs: (p: Prefs) => void; clearAll: () => void }) {
  const [sure, setSure] = useState(false);
  const Q = { "128": "Smallest files", "192": "Balanced", "320": "Highest quality" } as const;
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle eyebrow="Preferences" title="Settings" />
      <div className="mt-10 space-y-4">
        <section className={`${panel} rise p-6 sm:p-8`} style={{ "--i": 1 } as React.CSSProperties}>
          <h2 className="display text-2xl">Appearance</h2><p className="mt-1 text-sm text-ink2">Choose how MURIX looks on this device.</p>
          <div role="radiogroup" aria-label="Theme" className="mt-6 grid gap-3 sm:grid-cols-3">
            {THEMES.map((t) => { const on = prefs.theme === t.id; return (
              <button key={t.id} role="radio" aria-checked={on} aria-label={t.id} onClick={() => setPrefs({ ...prefs, theme: t.id })} className={`rounded-2xl border p-3 text-left transition duration-200 ${on ? "border-accent/60 bg-accent/5 ring-2 ring-accent/20" : "border-line hover:border-line2"}`}>
                <Preview id={t.id} /><span className="mt-3 flex items-center gap-2 text-sm font-medium">{t.icon}{t.label}{on && <i className="led ml-auto" />}</span>
              </button>); })}
          </div>
        </section>
        <section className={`${panel} rise p-6 sm:p-8`} style={{ "--i": 2 } as React.CSSProperties}>
          <h2 className="display text-2xl">MP3 quality</h2><p className="mt-1 max-w-xl text-sm text-ink2">Applies only when a file must be converted. MP3 files are saved exactly as provided and files whose license forbids changes are never converted.</p>
          <div className="mt-6"><Segmented label="MP3 quality" value={prefs.quality} onChange={(quality) => setPrefs({ ...prefs, quality })} options={(["128", "192", "320"] as const).map((k) => ({ id: k, label: `${k} kbps` }))} /></div>
          <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.12em] text-mute">{Q[prefs.quality]}</p>
        </section>
        <section className={`${panel} rise p-6 sm:p-8`} style={{ "--i": 3 } as React.CSSProperties}>
          <h2 className="display text-2xl">Your data</h2><p className="mt-1 max-w-xl text-sm text-ink2">History, favorites and preferences live only in this browser. Nothing is synced or sent anywhere.</p>
          <button className={`${btnGhost} mt-6 ${sure ? "!border-danger/60 !text-danger" : ""}`} onClick={() => (sure ? (clearAll(), setSure(false)) : setSure(true))} onBlur={() => setSure(false)}><Trash size={17} />{sure ? "Click again to erase history & favorites" : "Erase history & favorites"}</button>
        </section>
      </div>
    </div>
  );
}
