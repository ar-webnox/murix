"use client";
import { useId, useState } from "react";
import { hash } from "@/lib/seed";
/** Artwork with a generated fallback (vinyl grooves + crossfade curves) so every track still looks designed. */
export default function Cover({ src, seed, className = "h-24 w-24" }: { src?: string; seed: string; className?: string }) {
  const [bad, setBad] = useState(false); const id = useId().replace(/:/g, "");
  const h = hash(seed), rot = h % 360, dash = 40 + (h % 90);
  return (
    <div className={`relative shrink-0 overflow-hidden rounded-2xl bg-raised ring-1 ring-line2 ${className}`}>
      {src && !bad ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} className="h-full w-full object-cover" /> : (
        <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden>
          <defs><linearGradient id={id} gradientTransform={`rotate(${25 + (h % 70)})`}><stop offset="0" style={{ stopColor: "rgb(var(--raised))" }} /><stop offset="1" style={{ stopColor: "rgb(var(--bg2))" }} /></linearGradient></defs>
          <rect width="100" height="100" fill={`url(#${id})`} />
          {[46, 36, 26, 16].map((r) => <circle key={r} cx="50" cy="50" r={r} fill="none" style={{ stroke: "rgb(var(--ink) / .08)" }} strokeWidth="1" />)}
          <circle cx="50" cy="50" r="41" fill="none" style={{ stroke: "rgb(var(--accent))" }} strokeWidth="2.4" strokeLinecap="round" strokeDasharray={`${dash} 400`} transform={`rotate(${rot} 50 50)`} />
          <path d="M36 44c8 0 6 12 14 12s6-12 14-12" fill="none" style={{ stroke: "rgb(var(--ink) / .8)" }} strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="50" cy="50" r="2" style={{ fill: "rgb(var(--accent))" }} />
        </svg>
      )}
    </div>
  );
}
