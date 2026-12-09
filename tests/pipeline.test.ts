import { test, afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { clearCache } from "@/lib/server/cache";
import { Budget } from "@/lib/server/http";
import { resolveLink, searchTracks } from "@/lib/server/resolve";
import { jamendo } from "@/lib/server/sources/jamendo";
import { internetArchive } from "@/lib/server/sources/internet-archive";
import { GET as resolveGET } from "@/app/api/resolve/route";
import { GET as searchGET } from "@/app/api/search/route";
import { mock, restore, audio, json } from "./helpers";
beforeEach(clearCache); afterEach(() => { restore(); delete process.env.JAMENDO_CLIENT_ID; delete process.env.SPOTIFY_CLIENT_ID; delete process.env.SPOTIFY_CLIENT_SECRET; });
const ID = "4uLU6hMCjMI75M1A2tKUQC";
const P = { kind: "track" as const, id: ID, url: `https://open.spotify.com/track/${ID}` };
const oembed = (title: string) => [/open\.spotify\.com\/oembed/, () => json({ title, thumbnail_url: "https://i.scdn.co/image/x" })] as [RegExp, () => Response];
const ov = (rows: object[]) => [/api\.openverse\.org/, () => json({ results: rows })] as [RegExp, () => Response];
const row = (o: object) => ({ id: "1", title: "Sunrise", creator: "Free Artist", url: "https://archive.org/download/x/a.mp3", license: "by", license_version: "4.0", license_url: "https://creativecommons.org/licenses/by/4.0/", duration: 200000, ...o });
const ia = [/archive\.org\/advancedsearch/, () => json({ response: { docs: [] } })] as [RegExp, () => Response];

test("resolve: verified exact match -> available, with license info", async () => {
  process.env.SPOTIFY_CLIENT_ID = "i"; process.env.SPOTIFY_CLIENT_SECRET = "s";
  mock([[/accounts\.spotify\.com/, () => json({ access_token: "t", expires_in: 3600 })], [/api\.spotify\.com\/v1\/tracks/, () => json({ name: "Sunrise", artists: [{ name: "Free Artist" }], duration_ms: 200000, album: { images: [{ url: "https://i.scdn.co/a" }] } })], ov([row({})]), ia, [/a\.mp3/, () => audio()]]);
  const r = await resolveLink(P, new Budget(8000));
  assert.equal(r.status, "available"); assert.equal(r.meta.via, "spotify-webapi"); assert.equal(r.matches[0].license, "CC BY 4.0"); assert.equal(r.matches[0].verified, true);
});
test("resolve: oEmbed only (no artist) can never be 'available'", async () => {
  mock([oembed("Sunrise"), ov([row({})]), ia, [/a\.mp3/, () => audio()]]);
  const r = await resolveLink(P, new Budget(8000)); assert.equal(r.meta.via, "spotify-oembed"); assert.equal(r.status, "possible");
});
test("resolve: dead files are never returned; unavailable explains and offers alternatives", async () => {
  mock([oembed("Blinding Lights"), ov([row({ title: "Blinding Nights", url: "https://archive.org/download/x/dead.mp3" }), row({ id: "2", title: "Blinding Lighthouse", url: "https://archive.org/download/x/live.mp3" })]), ia, [/live\.mp3/, () => audio()]]);
  const r = await resolveLink(P, new Budget(8000));
  assert.equal(r.status, "unavailable"); assert.match(r.message, /No freely licensed source/);
  assert.ok([...r.matches, ...r.alternatives].every((t) => !t.fileUrl.includes("dead"))); assert.equal(r.matches.length, 0);
});
test("resolve: one failing source degrades gracefully; all failing -> 503", async () => {
  mock([oembed("Sunrise"), [/api\.openverse\.org/, () => new Response("x", { status: 500 })], [/archive\.org\/advancedsearch/, () => json({ response: { docs: [{ identifier: "id1", title: "Sunrise", creator: "Free Artist", licenseurl: "https://creativecommons.org/licenses/by/4.0/" }] } })], [/archive\.org\/metadata/, () => json({ files: [{ name: "s.mp3", format: "VBR MP3", length: "3:20" }] })], [/archive\.org\/download.*s\.mp3/, () => audio()]]);
  const r = await resolveLink(P, new Budget(8000)); assert.equal(r.matches.length, 1); assert.equal(r.sources.find((s) => s.id === "openverse")!.ok, false);
  clearCache(); mock([oembed("Sunrise"), [/openverse|archive\.org/, () => new Response("x", { status: 500 })]]);
  await assert.rejects(resolveLink({ ...P, id: "A".repeat(22) }, new Budget(8000)), (e: any) => e.code === "SOURCES_DOWN" && e.status === 503);
});
test("resolve: album links are recognised but not matched; Spotify 404 is clear", async () => {
  mock([oembed("Some Album")]); const r = await resolveLink({ ...P, kind: "album" }, new Budget(8000)); assert.equal(r.status, "unsupported");
  mock([[/oembed/, () => new Response("nf", { status: 404 })]]); await assert.rejects(resolveLink({ ...P, id: "B".repeat(22) }, new Budget(8000)), (e: any) => e.code === "NOT_FOUND");
});
test("search: ranks by coverage, drops unrelated and unverified results", async () => {
  mock([ov([row({ title: "Daft Funk Mix", creator: "X", url: "https://archive.org/download/x/1.mp3" }), row({ id: "3", title: "Unrelated", url: "https://archive.org/download/x/2.mp3" }), row({ id: "4", title: "Funk Mix Dead", url: "https://archive.org/download/x/3.mp3" })]), ia, [/\/1\.mp3/, () => audio()]]);
  const r = await searchTracks("daft funk", new Budget(8000)); assert.deepEqual(r.results.map((t) => t.title), ["Daft Funk Mix"]);
});
test("Jamendo is disabled without a key and filters non-downloadable tracks", async () => {
  assert.equal(jamendo.enabled(), false); process.env.JAMENDO_CLIENT_ID = "k"; assert.equal(jamendo.enabled(), true);
  mock([[/api\.jamendo\.com/, () => json({ results: [{ id: 1, name: "A", artist_name: "B", duration: 100, audiodownload_allowed: true, audiodownload: "https://prod-1.storage.jamendo.com/download/track/1/mp32/", license_ccurl: "https://creativecommons.org/licenses/by-nc/3.0/" }, { id: 2, name: "C", artist_name: "D", audiodownload_allowed: false, audiodownload: "https://prod-1.storage.jamendo.com/x" }, { id: 3, name: "E", audiodownload_allowed: true, audiodownload: "https://evil.com/x.mp3" }] })]]);
  const c = await jamendo.search({ text: "a" }, new Budget(5000)); assert.equal(c.length, 1); assert.equal(c[0].license, "CC BY-NC 3.0");
});
test("Internet Archive falls back to title-only when the artist query is empty", async () => {
  let q = 0; mock([[/advancedsearch/, () => json({ response: { docs: q++ === 0 ? [] : [{ identifier: "z", title: "T", licenseurl: "https://creativecommons.org/publicdomain/zero/1.0/" }] } })], [/metadata\/z/, () => json({ files: [{ name: "d/t 1.mp3", format: "MP3" }, { name: "c.jpg", format: "JPEG" }] })]]);
  const c = await internetArchive.search({ text: "t a", title: "t", artist: "a" }, new Budget(8000));
  assert.equal(q, 2); assert.equal(c.length, 1); assert.equal(c[0].license, "CC0"); assert.ok(c[0].fileUrl.endsWith("/d/t%201.mp3"));
});
test("routes: validation, envelope, cache headers and rate limiting", async () => {
  const ip = (n: string) => ({ headers: { "x-forwarded-for": n } });
  let r = await resolveGET(new Request("http://x/api/resolve?url=https://evil.com/x", ip("1.1.1.1"))); assert.equal(r.status, 400); assert.equal((await r.json()).error.code, "BAD_LINK");
  r = await searchGET(new Request("http://x/api/search?q=a", ip("1.1.1.2"))); assert.equal(r.status, 400);
  mock([ov([row({})]), ia, [/a\.mp3/, () => audio()]]);
  r = await searchGET(new Request("http://x/api/search?q=sunrise", ip("1.1.1.3"))); const j = await r.json();
  assert.equal(r.status, 200); assert.equal(j.ok, true); assert.match(r.headers.get("cache-control")!, /s-maxage=1800/); assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  let last = 200; for (let i = 0; i < 45; i++) last = (await searchGET(new Request("http://x/api/search?q=a", ip("9.9.9.9")))).status; assert.equal(last, 429);
});
