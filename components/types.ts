import type { LinkKind } from "@/lib/url";
export type Entry = { id: string; kind: LinkKind; url: string; at: number; fav: boolean; title?: string };
export type Prefs = { theme: "system" | "light" | "dark"; quality: "128" | "192" | "320" };
export type View = "discover" | "library" | "settings" | "help";
