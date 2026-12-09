import { useId } from "react";
/** MURIX mark: two crossfade curves (silver + lime) crossing into an X, inside a graphite tile. */
export function Mark({ size = 36, tile = true, className }: { size?: number; tile?: boolean; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden className={className}>
      <defs>
        <linearGradient id={`${id}t`} x1="4" y1="2" x2="36" y2="38"><stop stopColor="#23262c" /><stop offset="1" stopColor="#0b0c0e" /></linearGradient>
        <linearGradient id={`${id}s`} x1="8" y1="13" x2="32" y2="27"><stop stopColor="#ffffff" /><stop offset="1" stopColor="#9aa1ab" /></linearGradient>
      </defs>
      {tile && <><rect x="0.5" y="0.5" width="39" height="39" rx="11.5" fill={`url(#${id}t)`} /><rect x="0.5" y="0.5" width="39" height="39" rx="11.5" stroke="#ffffff" strokeOpacity=".16" /></>}
      <path d="M8.5 13C17 13 23 27 31.5 27" stroke={`url(#${id}s)`} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M8.5 27C17 27 23 13 31.5 13" stroke="#c8ff2e" strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  );
}
export function Wordmark({ className = "" }: { className?: string }) {
  return <span className={`display text-[1.35rem] font-extrabold uppercase tracking-[0.1em] ${className}`} style={{ fontStretch: "92%" }}>MURI<span className="text-acctext">X</span></span>;
}
export function Logo({ size = 34 }: { size?: number }) {
  return <span className="inline-flex items-center gap-3" aria-label="MURIX"><Mark size={size} /><Wordmark /></span>;
}
