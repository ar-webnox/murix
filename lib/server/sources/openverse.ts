import type { Source } from "./types";
import { getJson } from "../http";
import { isAllowedAudioUrl } from "../safe-url";
import { clean, licenseLabel } from "./util";
/** Openverse: keyless CC-licensed audio index. Anonymous rate limits apply (see docs/SOURCES.md). */
export const openverse: Source = {
  id: "openverse", name: "Openverse", enabled: () => true,
  async search(q, b) {
    const u = new URL("https://api.openverse.org/v1/audio/");
    u.searchParams.set("q", q.text); u.searchParams.set("page_size", "12");
    const j = await getJson(u.toString(), undefined, { timeout: 3000, retries: 1, budget: b });
    return (j.results ?? []).flatMap((r: any) => {
      if (!r?.url || !isAllowedAudioUrl(r.url) || !clean(r.title)) return [];
      return [{ id: `openverse:${r.id}`, source: "openverse", sourceName: "Openverse", title: clean(r.title), artist: clean(r.creator) || undefined, durationSec: r.duration ? Math.round(r.duration / 1000) : undefined, artworkUrl: typeof r.thumbnail === "string" ? r.thumbnail : undefined, license: licenseLabel(r.license_url, `CC ${String(r.license ?? "").toUpperCase()} ${r.license_version ?? ""}`.trim()), licenseUrl: r.license_url, landingUrl: r.foreign_landing_url, fileUrl: r.url }];
    });
  },
};
