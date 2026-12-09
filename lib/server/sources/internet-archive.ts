import type { Source } from "./types";
import { getJson } from "../http";
import { clean, licenseLabel, parseDuration } from "./util";
const esc = (s: string) => s.replace(/["\\()]/g, " ").replace(/\s+/g, " ").trim();
/** Internet Archive: keyless; only items carrying a Creative Commons / public-domain license URL are queried. */
export const internetArchive: Source = {
  id: "internet-archive", name: "Internet Archive", enabled: () => true,
  async search(q, b) {
    const lic = "mediatype:audio AND (licenseurl:*creativecommons* OR licenseurl:*publicdomain*)";
    const run = async (base: string) => {
      const u = new URL("https://archive.org/advancedsearch.php");
      u.searchParams.set("q", `${base} AND ${lic}`);
      for (const f of ["identifier", "title", "creator", "licenseurl"]) u.searchParams.append("fl[]", f);
      u.searchParams.set("rows", "4"); u.searchParams.set("output", "json");
      return ((await getJson(u.toString(), undefined, { timeout: 3000, retries: 1, budget: b })).response?.docs ?? []) as any[];
    };
    const t = esc(q.title ?? q.text);
    let docs = q.title && q.artist ? await run(`title:("${t}") AND creator:("${esc(q.artist)}")`) : await run(q.title ? `title:("${t}")` : `("${t}")`);
    if (!docs.length && q.title && q.artist) docs = await run(`title:("${t}")`);
    const lists = await Promise.allSettled(docs.slice(0, 3).map(async (d) => {
      const m = await getJson(`https://archive.org/metadata/${encodeURIComponent(d.identifier)}`, undefined, { timeout: 3000, retries: 0, budget: b });
      return (m.files ?? []).filter((f: any) => /mp3/i.test(f.format ?? "") && f.name).slice(0, 5).map((f: any) => ({
        id: `ia:${d.identifier}/${f.name}`, source: "internet-archive", sourceName: "Internet Archive",
        title: clean(f.title) || clean(d.title), artist: clean(f.creator ?? d.creator) || undefined, durationSec: parseDuration(f.length),
        artworkUrl: `https://archive.org/services/img/${encodeURIComponent(d.identifier)}`, license: licenseLabel(d.licenseurl), licenseUrl: d.licenseurl,
        landingUrl: `https://archive.org/details/${encodeURIComponent(d.identifier)}`,
        fileUrl: `https://archive.org/download/${encodeURIComponent(d.identifier)}/${String(f.name).split("/").map(encodeURIComponent).join("/")}`,
      }));
    }));
    return lists.flatMap((l) => (l.status === "fulfilled" ? l.value : []));
  },
};
