const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
const clean = (s: string) => s.normalize("NFC").replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, " ").replace(/\s+/g, " ").trim().replace(/^\.+|\.+$/g, "").trim();
/** "Artist - Title.ext", safe on Windows, macOS, Android and iOS. */
export function safeFilename(artist: string | undefined, title: string, ext: string): string {
  let base = [artist ? clean(artist) : "", clean(title)].filter(Boolean).join(" - ") || "track";
  base = Array.from(base).slice(0, 120).join("").trim().replace(/\.+$/, "");
  if (!base || RESERVED.test(base)) base = `_${base || "track"}`;
  return `${base}.${ext.replace(/[^a-z0-9]/gi, "").toLowerCase() || "audio"}`;
}
