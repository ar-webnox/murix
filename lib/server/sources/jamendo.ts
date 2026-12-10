import type { Source } from "./types";
import { env } from "../env";
import { ApiError, fetchRetry } from "../http";
import { isAllowedAudioUrl } from "../safe-url";
import { clean, licenseLabel } from "./util";
/** Jamendo: optional. Needs a free Client ID from devportal.jamendo.com (server-side env var only). Only tracks flagged downloadable are used. */
export const jamendo: Source = {
  id: "jamendo", name: "Jamendo", enabled: () => !!env("JAMENDO_CLIENT_ID"),
  async search(q, b) {
    const u = new URL("https://api.jamendo.com/v3.0/tracks/");
    u.searchParams.set("client_id", env("JAMENDO_CLIENT_ID")); u.searchParams.set("format", "json");
    u.searchParams.set("limit", "10"); u.searchParams.set("search", q.text); u.searchParams.set("audiodlformat", "mp32");
    u.searchParams.set("type", "single albumtrack"); // by default Jamendo returns album tracks only
    u.searchParams.set("imagesize", "200");
    const r = await fetchRetry(u.toString(), undefined, { timeout: 3000, retries: 1, budget: b });
    if (!r.ok) throw new ApiError("JAMENDO_UPSTREAM", `Jamendo answered HTTP ${r.status}.`, 502);
    let j: any; try { j = await r.json(); } catch { throw new ApiError("JAMENDO_UPSTREAM", "Jamendo sent an unreadable response.", 502); }
    // Jamendo answers HTTP 200 even for a bad Client ID; the failure is in the response envelope ("headers").
    const h = j?.headers;
    if (h && (h.status === "failed" || Number(h.code) > 0)) throw new ApiError("JAMENDO_AUTH", `Jamendo rejected the request${h.error_message ? `: ${String(h.error_message).slice(0, 160)}` : " (check JAMENDO_CLIENT_ID)"}.`, 502);
    return (j?.results ?? []).flatMap((t: any) => {
      if (!t?.audiodownload_allowed || !t.audiodownload || !isAllowedAudioUrl(t.audiodownload)) return [];
      const lic = typeof t.license_ccurl === "string" ? t.license_ccurl.replace(/^http:/, "https:") : undefined;
      return [{ id: `jamendo:${t.id}`, source: "jamendo", sourceName: "Jamendo", title: clean(t.name), artist: clean(t.artist_name) || undefined, durationSec: Number(t.duration) || undefined, artworkUrl: typeof t.image === "string" ? t.image : undefined, license: licenseLabel(lic), licenseUrl: lic, landingUrl: t.shareurl, fileUrl: t.audiodownload }];
    });
  },
};
