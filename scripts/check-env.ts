/* Runs MURIX's real integration code against the real services using YOUR environment variables.
 *   npm run check:env                      (reads .env.local / .env, then the shell environment)
 *   npm run check:env -- <spotify-url>     (also resolves that link end to end)
 * Nothing is mocked. If a service is unreachable from this machine the check says so. */
import { existsSync, readFileSync } from "node:fs";
import { Budget } from "../lib/server/http";
import { configChecks, liveChecks, type Check } from "../lib/server/status";
import { resolveLink } from "../lib/server/resolve";
import { parseLink } from "../lib/url";
import { resolveShortLink } from "../lib/server/spotify";
for (const f of [".env.local", ".env"]) if (existsSync(f)) for (const line of readFileSync(f, "utf8").split(/\r?\n/)) { const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2]; }
const icon = { pass: "PASS", fail: "FAIL", warn: "WARN", skip: "SKIP" } as const;
const show = (c: Check) => console.log(`${icon[c.state]}  ${c.label}\n      ${c.detail}${c.code ? `  [${c.code}]` : ""}`);
(async () => {
  console.log("MURIX environment check\n");
  const checks = [...configChecks(), ...(await liveChecks(new Budget(30_000)))]; checks.forEach(show);
  const arg = process.argv[2]; let extra: Check | null = null;
  if (arg) {
    const p = parseLink(arg);
    try {
      if (!p.ok) throw new Error(p.reason);
      const target = p.short ? await resolveShortLink(p.url, new Budget(15_000)) : p;
      const r = await resolveLink(target, new Budget(20_000));
      extra = { id: "link", label: `Resolve ${arg}`, state: "pass", detail: `${r.meta.kind} "${r.meta.title}"${r.meta.artist ? ` by ${r.meta.artist}` : " (no artist: oEmbed only)"} via ${r.meta.via}; status: ${r.status}; ${r.matches.length} match(es), ${r.alternatives.length} alternative(s).` };
    } catch (e) { extra = { id: "link", label: `Resolve ${arg}`, state: "fail", detail: (e as Error).message, code: (e as { code?: string }).code }; }
    show(extra);
  }
  const bad = [...checks, ...(extra ? [extra] : [])].filter((c) => c.state === "fail").length;
  console.log(`\n${bad ? `${bad} check(s) failed.` : "No failures."} (SKIP = optional and not configured)`); process.exit(bad ? 1 : 0);
})();
