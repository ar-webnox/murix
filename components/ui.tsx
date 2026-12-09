"use client";
import type { ReactNode } from "react";
export const btn = "inline-flex min-h-[44px] select-none items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-semibold transition duration-200 active:scale-[.98] disabled:pointer-events-none disabled:opacity-50";
export const btnPrimary = `${btn} bg-accent text-onaccent hover:-translate-y-px hover:shadow-[0_0_0_4px_rgb(var(--accent)/.2),0_14px_32px_-10px_rgb(var(--accent)/.6)]`;
export const btnGhost = `${btn} border border-line2 text-ink hover:bg-ink/5`;
export const iconBtn = "inline-grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line2 text-ink2 transition duration-200 hover:bg-ink/5 hover:text-ink active:scale-95";
export const panel = "rounded-3xl border border-line bg-surface/80 backdrop-blur-sm";
export const Eyebrow = ({ children, led = false }: { children: ReactNode; led?: boolean }) => <span className="eyebrow">{led && <i className="led" />}{children}</span>;
type Opt<T> = { id: T; label: ReactNode; count?: number; icon?: ReactNode };
const seg = (on: boolean) => `inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-medium transition duration-200 md:min-h-[40px] ${on ? "bg-raised text-ink shadow-[0_1px_0_rgb(var(--ink)/.12)_inset,0_6px_18px_-8px_rgb(0_0_0/.6)] ring-1 ring-line2" : "text-mute hover:text-ink"}`;
const track = "inline-flex max-w-full flex-wrap gap-1 rounded-full border border-line bg-bg2/60 p-1";
export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: Opt<T>[]; label: string }) {
  return <div role="radiogroup" aria-label={label} className={track}>{options.map((o) => <button key={o.id} role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)} className={seg(value === o.id)}>{o.icon}{o.label}</button>)}</div>;
}
export function Tabs<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: Opt<T>[]; label: string }) {
  return <div role="tablist" aria-label={label} className={track}>{options.map((o) => <button key={o.id} role="tab" aria-selected={value === o.id} onClick={() => onChange(o.id)} className={seg(value === o.id)}>{o.label}{o.count !== undefined && <span className="font-mono text-[11px] text-mute">{o.count}</span>}</button>)}</div>;
}
export function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="rise flex flex-col items-center rounded-3xl border border-dashed border-line2 px-6 py-14 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-full border border-line2 bg-surface text-acctext">{icon}</div>
      <p className="display mt-5 text-xl">{title}</p><p className="mt-2 max-w-sm text-sm text-ink2">{text}</p>{action && <div className="mt-6">{action}</div>}
    </div>
  );
}
export const PageTitle = ({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) => (
  <header className="rise flex flex-wrap items-end justify-between gap-4"><div><Eyebrow>{eyebrow}</Eyebrow><h1 className="display mt-3 text-4xl sm:text-5xl">{title}</h1></div>{children}</header>
);
