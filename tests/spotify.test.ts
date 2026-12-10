/* Spotify / Jamendo / signing diagnostics.
 * Two kinds of test live here and they are labelled so nobody mistakes one for the other:
 *  - "real-world URL corpus": real URLs collected from the live web, run through the real parser (no mocks, no network).
 *  - "(mocked HTTP)": error-handling logic exercised with a fake fetch. These prove our code handles the documented
 *    response shapes; they do NOT prove Spotify/Jamendo accept your credentials. Use `npm run check:env` or /api/status?live=1 for that. */
import { test, afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { extractSpotifyLink, parseLink } from "@/lib/url";
import { env } from "@/lib/server/env";
import { Budget } from "@/lib/server/http";
import { resetSpotifyState, resolveShortLink, spotifyMeta } from "@/lib/server/spotify";
import { jamendo } from "@/lib/server/sources/jamendo";
import { configChecks, liveChecks } from "@/lib/server/status";
import { signUrl } from "@/lib/server/sign";
import { clearCache } from "@/lib/server/cache";
import { GET as resolveGET } from "@/app/api/resolve/route";
import { GET as statusGET } from "@/app/api/status/route";
import { mock, restore, json } from "./helpers";
const ID = "0VjIjW4GlUZAMYd2vXMi3b";
const P = { kind: "track" as const, id: ID, url: `https://open.spotify.com/track/${ID}` };
const B = () => new Budget(8000);
const KEYS = ["SPOTIFY_CLIENT_ID", "SPOTIFY_CLIENT_SECRET", "JAMENDO_CLIENT_ID", "MURIX_SIGNING_SECRET", "MUSIO_SIGNING_SECRET"];
const saved: Record<string, string | undefined> = {};
beforeEach(() => { KEYS.forEach((k) => { saved[k] = process.env[k]; delete process.env[k]; }); resetSpotifyState(); clearCache(); });
afterEach(() => { restore(); KEYS.forEach((k) => (saved[k] === undefined ? delete process.env[k] : (process.env[k] = saved[k]))); });
const withProd = async (fn: () => unknown) => { const e = process.env.NODE_ENV; (process.env as any).NODE_ENV = "production"; try { return await fn(); } finally { (process.env as any).NODE_ENV = e; } };
const creds = () => { process.env.SPOTIFY_CLIENT_ID = "cid"; process.env.SPOTIFY_CLIENT_SECRET = "sec"; };
const token = [/accounts\.spotify\.com\/api\/token/, () => json({ access_token: "t", expires_in: 3600 })] as [RegExp, () => Response];
const oembed = (title = "Blinding Lights") => [/open\.spotify\.com\/oembed/, () => json({ title, thumbnail_url: "https://i.scdn.co/image/x", html: `<iframe src="https://open.spotify.com/embed/track/${ID}?utm_source=oembed"></iframe>` })] as [RegExp, () => Response];

// ---------- real-world URL corpus (no mocks) ----------
test("real-world URL corpus: every link shape seen in the wild is detected and canonicalised", () => {
  const T = `https://open.spotify.com/track/${ID}`;
  const ok: [string, string][] = [
    [T, T], [`${T}?si=cd1260e697304c4f`, T], [`https://open.spotify.com/intl-es/track/${ID}`, T], [`open.spotify.com/track/${ID}`, T], [`${T}?utm_source=copy-link&utm_medium=social`, T],
    [`https://open.spotify.com/embed/track/${ID}?utm_source=generator`, T], [`spotify:track:${ID}`, T], [`  ${T}\n`, T],
    [`Blinding Lights by The Weeknd ${T}?si=2d9bac1a48d7485f`, T], [`Check this out!\n${T}?si=abc.`, T], [`(${T})`, T],
    ["https://open.spotify.com/album/2ZfHkwHuoAZrlz7RMj0PDz", "https://open.spotify.com/album/2ZfHkwHuoAZrlz7RMj0PDz"],
    ["https://open.spotify.com/playlist/5obfhTAF0QrC14yOAAanS3?si=8f06df3b0227476a", "https://open.spotify.com/playlist/5obfhTAF0QrC14yOAAanS3"],
    ["https://open.spotify.com/user/spotify/playlist/37i9dQZF1DXcBWIGoYBMwo", "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBMwo"],
    ["https://open.spotify.com/artist/1Xyo4u8uXC1ZmMpatF05PJ", "https://open.spotify.com/artist/1Xyo4u8uXC1ZmMpatF05PJ"],
  ];
  for (const [input, canon] of ok) { const p = parseLink(input); assert.ok(p.ok && !p.short && p.url === canon, `${JSON.stringify(input)} -> ${JSON.stringify(p)}`); }
  const s = parseLink("Listen: https://spotify.link/AbCdEfGhIjK?x=1"); assert.ok(s.ok && s.short === true && s.url === "https://spotify.link/AbCdEfGhIjK");
});
test("real-world URL corpus: podcasts, incomplete and hostile links are refused with the right reason", () => {
  assert.match((parseLink("https://open.spotify.com/episode/7makk4oTQel546B0PZlDM5") as any).reason, /Podcast/);
  assert.match((parseLink("spotify:show:5eXZwvvxt3K2dxha3BSaAe") as any).reason, /Podcast/);
  assert.match((parseLink("https://spotify.link/ab") as any).reason, /incomplete/);
  for (const u of [`https://open.spotify.com@evil.com/track/${ID}`, `https://open.spotify.com.evil.com/track/${ID}`, `https://evil.com/track/${ID}`, `http://open.spotify.com/track/${ID}`, `javascript:alert(1)//open.spotify.com/track/${ID}x`, `https://spotify.link.evil.com/AbCdEf`, "https://open.spotify.com/track/tooshort"]) assert.equal(parseLink(u).ok, false, u);
  const odd = parseLink(`https://evil.com/?r=open.spotify.com/track/${ID}&token=SECRET`); assert.ok(odd.ok && !odd.short && odd.url === `https://open.spotify.com/track/${ID}`, "canonical URL is rebuilt, never echoed");
  assert.equal(extractSpotifyLink("no link here"), null);
});

// ---------- env handling ----------
test("env(): trims whitespace/newlines, strips wrapping quotes, ignores placeholders", () => {
  process.env.SPOTIFY_CLIENT_ID = "  abc123\n"; assert.equal(env("SPOTIFY_CLIENT_ID"), "abc123");
  process.env.SPOTIFY_CLIENT_ID = '"abc123"'; assert.equal(env("SPOTIFY_CLIENT_ID"), "abc123");
  process.env.SPOTIFY_CLIENT_ID = "your_client_id"; assert.equal(env("SPOTIFY_CLIENT_ID"), ""); delete process.env.SPOTIFY_CLIENT_ID; assert.equal(env("SPOTIFY_CLIENT_ID"), "");
});

// ---------- Spotify (mocked HTTP) ----------
test("(mocked HTTP) Web API success maps title, artists, duration and artwork", async () => {
  creds(); mock([token, [/api\.spotify\.com\/v1\/tracks\/0Vj/, () => json({ name: "Blinding Lights", artists: [{ name: "The Weeknd" }], duration_ms: 200040, album: { images: [{ url: "https://i.scdn.co/a" }] } })]]);
  const m = await spotifyMeta(P, B()); assert.deepEqual([m.via, m.title, m.artist, m.durationSec, m.artworkUrl, m.degraded], ["spotify-webapi", "Blinding Lights", "The Weeknd", 200, "https://i.scdn.co/a", undefined]);
});
test("(mocked HTTP) invalid_client falls back to oEmbed, is flagged and is not retried against Spotify for 60 s", async () => {
  creds(); const calls = mock([[/accounts\.spotify\.com/, () => json({ error: "invalid_client" }, 400)], oembed()]);
  const a = await spotifyMeta(P, B()); assert.equal(a.via, "spotify-oembed"); assert.equal(a.degraded?.code, "SPOTIFY_AUTH"); assert.match(a.degraded!.message, /Client ID/);
  await spotifyMeta(P, B()); assert.equal(calls.filter((c) => c.includes("/api/token")).length, 1);
});
test("(mocked HTTP) 403 from the Web API explains the Premium / Development Mode requirement", async () => {
  creds(); mock([token, [/api\.spotify\.com/, () => json({ error: { status: 403 } }, 403)], oembed()]);
  const m = await spotifyMeta(P, B()); assert.equal(m.degraded?.code, "SPOTIFY_FORBIDDEN"); assert.match(m.degraded!.message, /Premium/); assert.equal(m.title, "Blinding Lights");
});
test("(mocked HTTP) 401 refreshes the token once; 429 degrades; 404 is a real not-found (no fallback)", async () => {
  creds(); let n = 0; const calls = mock([token, [/api\.spotify\.com/, () => (++n === 1 ? json({}, 401) : json({ name: "X", artists: [{ name: "Y" }], duration_ms: 1000, album: { images: [] } }))]]);
  assert.equal((await spotifyMeta(P, B())).via, "spotify-webapi"); assert.equal(calls.filter((c) => c.includes("/api/token")).length, 2);
  resetSpotifyState(); mock([token, [/api\.spotify\.com/, () => json({}, 429)], oembed()]); assert.equal((await spotifyMeta(P, B())).degraded?.code, "SPOTIFY_RATE_LIMIT");
  resetSpotifyState(); mock([token, [/api\.spotify\.com/, () => json({}, 404)], oembed()]); await assert.rejects(spotifyMeta(P, B()), (e: any) => e.code === "NOT_FOUND" && e.status === 404);
});
test("(mocked HTTP) without credentials only oEmbed is used (title + artwork, no artist) and nothing is flagged degraded", async () => {
  const calls = mock([oembed()]); const m = await spotifyMeta(P, B());
  assert.deepEqual([m.via, m.artist, m.degraded], ["spotify-oembed", undefined, undefined]); assert.ok(!calls.some((c) => c.includes("accounts.spotify.com")));
});
test("(mocked HTTP) oEmbed failures: 404 -> NOT_FOUND, 500 -> SPOTIFY_UNAVAILABLE, empty -> SPOTIFY_UNAVAILABLE", async () => {
  mock([[/oembed/, () => new Response("", { status: 404 })]]); await assert.rejects(spotifyMeta(P, B()), (e: any) => e.code === "NOT_FOUND");
  mock([[/oembed/, () => new Response("", { status: 500 })]]); await assert.rejects(spotifyMeta(P, B()), (e: any) => e.code === "SPOTIFY_UNAVAILABLE");
  mock([[/oembed/, () => json({})]]); await assert.rejects(spotifyMeta(P, B()), (e: any) => e.code === "SPOTIFY_UNAVAILABLE");
});
test("(mocked HTTP) spotify.link resolution uses the documented oEmbed iframe address", async () => {
  mock([[/oembed.*spotify\.link/, () => json({ title: "T", iframe_url: `https://open.spotify.com/embed/track/${ID}?utm_source=oembed` })]]);
  assert.deepEqual(await resolveShortLink("https://spotify.link/AbCdEfGhIjK", B()), P);
  mock([[/oembed/, () => json({ title: "T", html: `<iframe src="https://open.spotify.com/embed/album/${ID}?utm_source=oembed"></iframe>` })]]); assert.equal((await resolveShortLink("https://spotify.link/AbCdEfGhIjK", B())).kind, "album");
  mock([[/oembed/, () => json({ title: "T", html: "<div/>" })]]); await assert.rejects(resolveShortLink("https://spotify.link/AbCdEfGhIjK", B()), (e: any) => e.code === "SHORT_LINK");
  mock([[/oembed/, () => json({ title: "T", iframe_url: `https://open.spotify.com/embed/episode/${ID}` })]]); await assert.rejects(resolveShortLink("https://spotify.link/AbCdEfGhIjK", B()), (e: any) => e.code === "UNSUPPORTED");
});
test("(mocked HTTP) /api/resolve accepts a spotify.link and degraded results are cached for only 60 s at the CDN", async () => {
  creds(); mock([[/oembed.*spotify\.link/, () => json({ title: "T", iframe_url: `https://open.spotify.com/embed/track/${ID}` })], [/accounts\.spotify\.com/, () => json({ error: "invalid_client" }, 400)], oembed(), [/openverse|archive\.org\/advancedsearch/, () => json({ results: [], response: { docs: [] } })]]);
  const r = await resolveGET(new Request("http://x/api/resolve?url=" + encodeURIComponent("https://spotify.link/AbCdEfGhIjK"), { headers: { "x-forwarded-for": "5.5.5.1" } })); const j = await r.json();
  assert.equal(r.status, 200); assert.equal(j.data.meta.id, ID); assert.equal(j.data.meta.degraded.code, "SPOTIFY_AUTH"); assert.match(r.headers.get("cache-control")!, /s-maxage=60,/);
});

// ---------- Jamendo (mocked HTTP) ----------
test("(mocked HTTP) Jamendo: a bad Client ID (HTTP 200 + failed envelope) is an error, not silent 'no results'", async () => {
  process.env.JAMENDO_CLIENT_ID = " bad "; mock([[/api\.jamendo\.com/, () => json({ headers: { status: "failed", code: 5, error_message: "Invalid client_id", warnings: "", results_count: 0 }, results: [] })]]);
  await assert.rejects(jamendo.search({ text: "x" }, B()), (e: any) => e.code === "JAMENDO_AUTH" && /Invalid client_id/.test(e.message));
});
test("(mocked HTTP) Jamendo: request includes singles, trimmed id; https license; empty audiodownload skipped", async () => {
  process.env.JAMENDO_CLIENT_ID = " abc12345\n"; let url = "";
  mock([[/api\.jamendo\.com/, (u) => { url = u.toString(); return json({ headers: { status: "success", code: 0, error_message: "", warnings: "", results_count: 2 }, results: [
    { id: "1", name: "A", artist_name: "B", duration: 100, audiodownload_allowed: true, audiodownload: "https://prod-1.storage.jamendo.com/download/track/1/mp32/", license_ccurl: "http://creativecommons.org/licenses/by-nc-nd/3.0/", image: "https://usercontent.jamendo.com?type=album&id=1", shareurl: "https://www.jamendo.com/track/1" },
    { id: "2", name: "C", artist_name: "D", audiodownload_allowed: false, audiodownload: "" }] }); }]]);
  const r = await jamendo.search({ text: "x" }, B()); assert.equal(r.length, 1); assert.equal(r[0].license, "CC BY-NC-ND 3.0"); assert.equal(r[0].licenseUrl, "https://creativecommons.org/licenses/by-nc-nd/3.0/");
  const q = new URL(url).searchParams; assert.equal(q.get("client_id"), "abc12345"); assert.equal(q.get("type"), "single albumtrack"); assert.equal(q.get("audiodlformat"), "mp32");
});

// ---------- signing + status ----------
test("signing: production needs MURIX_SIGNING_SECRET >= 16 chars (legacy MUSIO_ name still honoured)", async () => {
  await withProd(() => {
    assert.equal(signUrl("https://archive.org/a.mp3"), undefined);
    process.env.MURIX_SIGNING_SECRET = "short"; assert.equal(signUrl("https://archive.org/a.mp3"), undefined);
    process.env.MURIX_SIGNING_SECRET = "  a-long-enough-random-secret \n"; assert.ok(signUrl("https://archive.org/a.mp3"));
    delete process.env.MURIX_SIGNING_SECRET; process.env.MUSIO_SIGNING_SECRET = "legacy-name-still-works-ok"; assert.ok(signUrl("https://archive.org/a.mp3"));
  });
});
test("configChecks(): reports exactly which variables are missing, partial or weak and never echoes a value", async () => {
  await withProd(() => {
    let c = Object.fromEntries(configChecks().map((x) => [x.id, x])); assert.deepEqual([c["spotify-config"].state, c["jamendo-config"].state, c["signing-config"].state, c["signing-config"].code], ["skip", "skip", "fail", "MISSING"]);
    process.env.SPOTIFY_CLIENT_ID = "only-id"; process.env.MURIX_SIGNING_SECRET = "tiny"; c = Object.fromEntries(configChecks().map((x) => [x.id, x])); assert.deepEqual([c["spotify-config"].state, c["spotify-config"].code, c["signing-config"].code], ["warn", "PARTIAL", "TOO_SHORT"]);
    process.env.SPOTIFY_CLIENT_SECRET = "top-secret-value"; process.env.MURIX_SIGNING_SECRET = "a-long-enough-random-secret"; process.env.JAMENDO_CLIENT_ID = "jid12345";
    const all = configChecks(); assert.ok(all.every((x) => x.state === "pass")); const blob = JSON.stringify(all); for (const v of ["only-id", "top-secret-value", "a-long-enough-random-secret", "jid12345"]) assert.ok(!blob.includes(v), "must not leak " + v);
  });
});
test("(mocked HTTP) liveChecks(): pass/skip/fail are reported per integration with the real error code", async () => {
  creds(); process.env.JAMENDO_CLIENT_ID = "jid"; process.env.MURIX_SIGNING_SECRET = "a-long-enough-random-secret";
  mock([[/oembed/, () => json({ title: "Blinding Lights", thumbnail_url: "x" })], [/accounts\.spotify\.com/, () => json({ error: "invalid_client" }, 400)], [/api\.jamendo\.com/, () => json({ headers: { status: "failed", code: 5, error_message: "Invalid client_id" }, results: [] })], [/openverse/, () => json({ results: [] })], [/advancedsearch/, () => json({ response: { docs: [] } })]]);
  const c = Object.fromEntries((await liveChecks(B())).map((x) => [x.id, x]));
  assert.equal(c["spotify-oembed"].state, "pass"); assert.deepEqual([c["spotify-api"].state, c["spotify-api"].code], ["fail", "SPOTIFY_AUTH"]); assert.deepEqual([c.jamendo.state, c.jamendo.code], ["fail", "JAMENDO_AUTH"]); assert.equal(c.openverse.state, "pass"); assert.equal(c["internet-archive"].state, "pass");
  assert.match(c["spotify-oembed"].detail, /No artist/);
});
test("/api/status: config-only by default, rate limited, never returns secrets", async () => {
  process.env.SPOTIFY_CLIENT_ID = "id-xyz"; process.env.SPOTIFY_CLIENT_SECRET = "secret-xyz";
  const r = await statusGET(new Request("http://x/api/status", { headers: { "x-forwarded-for": "5.5.5.2" } })); const t = await r.text();
  assert.equal(r.status, 200); assert.equal(r.headers.get("cache-control"), "no-store"); assert.ok(!t.includes("secret-xyz") && !t.includes("id-xyz")); assert.equal(JSON.parse(t).live, false);
  let last = 200; for (let i = 0; i < 6; i++) last = (await statusGET(new Request("http://x/api/status?live=1", { headers: { "x-forwarded-for": "5.5.5.3" } }))).status; assert.equal(last, 429);
});
