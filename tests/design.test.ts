import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { hash, peaks } from "@/lib/seed";
import { detectMode, normalizeLink } from "@/lib/omnibar";
const ROOT = join(__dirname, "..");
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? (["node_modules", ".next", ".git"].includes(n) ? [] : walk(p)) : [p]; });
const SHIMS = ["lib/store.ts", "lib/server/sign.ts", "app/layout.tsx", "docs/DEPLOY.md", "tests/security.test.ts", "tests/design.test.ts", "tests/e2e/e2e.py"]; // intentional backward-compat references

test("brand audit: no old-brand strings remain outside the documented compatibility shims", () => {
  const hits = walk(ROOT).filter((f) => !/package-lock\.json$|\.(png|ico|woff2?)$/.test(f) && !SHIMS.includes(relative(ROOT, f))).filter((f) => /musio/i.test(readFileSync(f, "utf8"))).map((f) => relative(ROOT, f));
  assert.deepEqual(hits, []);
});
test("brand assets: favicon, manifest, metadata and docs say MURIX", () => {
  assert.match(readFileSync(join(ROOT, "app/icon.svg"), "utf8"), /#c8ff2e/i);
  assert.match(readFileSync(join(ROOT, "app/manifest.ts"), "utf8"), /name: "MURIX"/);
  const layout = readFileSync(join(ROOT, "app/layout.tsx"), "utf8"); assert.match(layout, /MURIX – Your Music\. One Link Away\./); assert.match(layout, /siteName: "MURIX"/);
  assert.equal(JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).name, "murix");
  for (const f of ["docs/DEPLOY.md", "docs/SOURCES.md"]) assert.match(readFileSync(join(ROOT, f), "utf8"), /MURIX/);
});
test("visuals are deterministic and in range (same track, same waveform and cover)", () => {
  assert.equal(hash("abc"), hash("abc")); assert.notEqual(hash("abc"), hash("abd"));
  const a = peaks("track-1", 52), b = peaks("track-1", 52), c = peaks("track-2", 52);
  assert.deepEqual(a, b); assert.notDeepEqual(a, c); assert.equal(a.length, 52); assert.ok(a.every((v) => v >= 18 && v <= 100));
});
test("omnibar detects links vs searches and normalizes bare spotify URLs", () => {
  assert.equal(detectMode(""), null); assert.equal(detectMode("   "), null);
  for (const v of ["https://open.spotify.com/track/abc", "http://x.com", "open.spotify.com/track/abc", "www.spotify.com/x", "spotify:track:abc", "https://evil.com/x"]) assert.equal(detectMode(v), "link", v);
  for (const v of ["ambient", "daft punk one more time", "lo-fi beats", "spotify playlist ideas"]) assert.equal(detectMode(v), v === "spotify playlist ideas" ? "search" : "search", v);
  assert.equal(normalizeLink("open.spotify.com/track/abc"), "https://open.spotify.com/track/abc"); assert.equal(normalizeLink("www.open.spotify.com/x"), "https://open.spotify.com/x"); assert.equal(normalizeLink("https://open.spotify.com/x"), "https://open.spotify.com/x"); assert.equal(normalizeLink("ambient"), "ambient");
});
