"use client";
import { Wordmark, Mark } from "./Brand";
import type { View } from "./types";
type Go = (v: View, sub?: string) => void;
const col = "min-h-[44px] inline-flex items-center text-sm text-ink2 transition hover:text-ink";
export default function Footer({ go }: { go: Go }) {
  const L = ({ v, sub, children }: { v: View; sub?: string; children: string }) => <li><a href={`#${v}${sub ? `/${sub}` : ""}`} onClick={(e) => { e.preventDefault(); go(v, sub); }} className={col}>{children}</a></li>;
  return (
    <footer className="relative mt-32 overflow-hidden border-t border-line pb-28 md:pb-10">
      <div className="mx-auto max-w-page px-5 pt-14 sm:px-8">
        <div className="grid gap-12 md:grid-cols-[1.4fr_1fr_1fr]">
          <div><div className="flex items-center gap-3"><Mark size={34} /><Wordmark /></div><p className="mt-5 max-w-sm text-sm leading-relaxed text-ink2">Find openly licensed music and save it as clean, tagged MP3. MURIX never rips streams or bypasses DRM.</p></div>
          <nav aria-label="Product"><p className="eyebrow">Product</p><ul className="mt-3"><L v="discover">Discover</L><L v="library">Library</L><L v="settings">Settings</L></ul></nav>
          <nav aria-label="Resources"><p className="eyebrow">Resources</p><ul className="mt-3"><L v="help" sub="faq">FAQ</L><L v="help" sub="sources">Sources &amp; licenses</L><L v="help" sub="privacy">Privacy</L><L v="help" sub="about">About</L></ul></nav>
        </div>
        <div className="mt-12 flex flex-col justify-between gap-3 border-t border-line pt-6 font-mono text-[11px] uppercase tracking-[0.12em] text-mute sm:flex-row"><span>© {new Date().getFullYear()} MURIX</span><span>Free music · Open licenses · Your device</span></div>
      </div>
      <div aria-hidden className="display mask-fade pointer-events-none mt-6 select-none text-center font-extrabold leading-[0.8] text-ink/[0.06]" style={{ fontSize: "clamp(5rem, 24vw, 21rem)", fontStretch: "80%" }}>MURIX</div>
    </footer>
  );
}
