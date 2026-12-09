import type { Source } from "./types";
import { getJson } from "../http";
import { isAllowedAudioUrl } from "../safe-url";
import { clean, licenseLabel } from "./util";
/** Jamendo: optional. Needs a free JAMENDO_CLIENT_ID (server-side env var only). Only tracks flagged downloadable are used. */
export const jamendo: Source = {
  id: "jamendo", name: "Jamendo", enabled: () => !!process.env.JAMENDO_CLIENT_ID,
  async search(q, b) {
    const u = new URL("https://api.jamendo.com/v3.0/tracks/");
    u.searchParams.set("client_id", process.env.JAMENDO_CLIENT_ID!); u.searchParams.set("format", "json");
    u.searchParams.set("limit", "10"); u.searchParams.set("search", q.text); u.searchParams.set("audiodlformat", "mp32");
    const j = await getJson(u.toString(), undefined, { timeout: 3000, retries: 1, budget: b });
    return (j.results ?? []).flatMap((r: any) => {
      if (!r?.audiodownload_allowed || !r.audiodownload || !isAllowedAudioUrl(r.audiodownload)) return [];
      return [{ id: `jamendo:${r.id}`, source: "jamendo", sourceName: "Jamendo", title: clean(r.name), artist: clean(r.artist_name) || undefined, durationSec: Number(r.duration) || undefined, artworkUrl: typeof r.image === "string" ? r.image : undefined, license: licenseLabel(r.license_ccurl), licenseUrl: r.license_ccurl, landingUrl: r.shareurl, fileUrl: r.audiodownload }];
    });
  },
};
