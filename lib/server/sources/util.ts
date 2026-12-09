export function licenseLabel(url?: string, fallback = "Unknown license"): string {
  if (!url) return fallback;
  const m = url.match(/creativecommons\.org\/licenses\/([a-z-]+)\/([\d.]+)/i);
  if (m) return `CC ${m[1].toUpperCase()} ${m[2]}`;
  if (/publicdomain\/zero/i.test(url)) return "CC0";
  if (/publicdomain/i.test(url)) return "Public Domain";
  return fallback;
}
export function parseDuration(v: unknown): number | undefined {
  if (typeof v === "number" && v > 0) return Math.round(v);
  if (typeof v !== "string") return undefined;
  if (v.includes(":")) { const p = v.split(":").map(Number); if (p.some(Number.isNaN)) return undefined; return Math.round(p.reduce((a, n) => a * 60 + n, 0)); }
  const n = Number(v); return n > 0 ? Math.round(n) : undefined;
}
export const clean = (s: unknown) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, 200) : "");
