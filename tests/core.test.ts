import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { parseLink } from "@/lib/url";
import { norm, scoreMatch, coverage } from "@/lib/match";
import { isAllowedAudioUrl, verifyAudio } from "@/lib/server/safe-url";
import { ApiError, Budget, fetchRetry } from "@/lib/server/http";
import { allow } from "@/lib/server/ratelimit";
import { cached, clearCache } from "@/lib/server/cache";
import { mock, restore, audio, hang } from "./helpers";
afterEach(restore);
const ID = "4uLU6hMCjMI75M1A2tKUQC";

test("parseLink accepts canonical, intl and trailing-slash Spotify links", () => {
  for (const u of [`https://open.spotify.com/track/${ID}`, `https://open.spotify.com/intl-fr/track/${ID}?si=abc`, `https://open.spotify.com/album/${ID}/`]) assert.equal(parseLink(u).ok, true);
  const p = parseLink(`https://open.spotify.com/intl-de/playlist/${ID}?si=x`); assert.ok(p.ok && "kind" in p && p.kind === "playlist" && p.url === `https://open.spotify.com/playlist/${ID}`);
});
test("parseLink rejects bad input", () => {
  for (const u of ["", "nope", `http://open.spotify.com/track/${ID}`, `https://evil.com/track/${ID}`, `https://open.spotify.com.evil.com/track/${ID}`, "https://open.spotify.com/track/short", `https://open.spotify.com/show/${ID}`, "https://open.spotify.com/" + "a".repeat(400)]) assert.equal(parseLink(u).ok, false, u);
});
test("norm strips remaster tags, features and accents", () => {
  assert.equal(norm("Déjà Vu - 2011 Remastered"), "deja vu"); assert.equal(norm("Song (feat. X) [Live]"), "song"); assert.equal(norm("Rock & Roll"), "rock and roll");
});
test("scoreMatch: exact, similar, alternative and caps", () => {
  assert.equal(scoreMatch({ title: "Blinding Lights", artist: "The Weeknd", durationSec: 200 }, { title: "Blinding Lights (Remastered)", artist: "The Weeknd", durationSec: 201 }).verdict, "exact");
  assert.equal(scoreMatch({ title: "Blinding Lights" }, { title: "Blinding Lights", artist: "The Weeknd" }).verdict, "similar"); // unknown artist can never be exact
  assert.equal(scoreMatch({ title: "Blinding Lights", artist: "The Weeknd", durationSec: 200 }, { title: "Blinding Lights", artist: "The Weeknd", durationSec: 400 }).verdict, "similar"); // duration mismatch
  assert.equal(scoreMatch({ title: "Blinding Lights", artist: "The Weeknd" }, { title: "Sunrise Over Hills", artist: "Someone" }).verdict, "alternative");
  assert.equal(scoreMatch({ title: "Hello", artist: "Adele" }, { title: "Hello", artist: "Lionel Richie" }).verdict, "alternative");
  assert.equal(coverage("daft punk", "Daft Punk - One More Time"), 1);
});
test("isAllowedAudioUrl blocks SSRF-style and lookalike hosts", () => {
  assert.ok(isAllowedAudioUrl("https://archive.org/download/a/b.mp3")); assert.ok(isAllowedAudioUrl("https://ia800.us.archive.org/x.mp3")); assert.ok(isAllowedAudioUrl("https://prod-1.storage.jamendo.com/x"));
  for (const u of ["http://archive.org/a.mp3", "https://127.0.0.1/a.mp3", "https://localhost/a.mp3", "https://[::1]/a.mp3", "https://evilarchive.org/a.mp3", "https://archive.org.evil.com/a.mp3", "https://user:pw@archive.org/a.mp3", "https://archive.org:8443/a.mp3", "ftp://archive.org/a", "garbage"]) assert.equal(isAllowedAudioUrl(u), false, u);
});
test("verifyAudio: ok, 404, html, HEAD-405 fallback, redirect checks", async () => {
  const b = () => new Budget(8000);
  mock([[/ok\.mp3/, () => audio()], [/html/, () => new Response(null, { status: 200, headers: { "content-type": "text/html" } })], [/nohead/, (_u, i) => (i?.method === "HEAD" ? new Response(null, { status: 405 }) : new Response(null, { status: 206, headers: { "content-type": "audio/mpeg", "content-range": "bytes 0-0/9999" } }))],
    [/redir-good/, () => new Response(null, { status: 302, headers: { location: "https://ia800.us.archive.org/ok.mp3" } })], [/ia800.*ok\.mp3/, () => audio()], [/redir-bad/, () => new Response(null, { status: 302, headers: { location: "http://169.254.169.254/latest" } })]]);
  assert.deepEqual((await verifyAudio("https://archive.org/ok.mp3", b())).ok, true);
  assert.equal((await verifyAudio("https://archive.org/missing.mp3", b())).ok, false);
  assert.match((await verifyAudio("https://archive.org/html", b())).reason!, /Not audio/);
  const nh = await verifyAudio("https://archive.org/nohead.mp3", b()); assert.ok(nh.ok && nh.bytes === 9999);
  assert.ok((await verifyAudio("https://archive.org/redir-good", b())).ok);
  assert.equal((await verifyAudio("https://archive.org/redir-bad", b())).reason, "Host not allowed");
});
test("fetchRetry retries 503 then succeeds; times out cleanly", async () => {
  let n = 0; mock([[/flaky/, () => (++n < 2 ? new Response("x", { status: 503 }) : new Response("ok"))], [/slow/, hang]]);
  assert.equal(await (await fetchRetry("https://a/flaky")).text(), "ok"); assert.equal(n, 2);
  await assert.rejects(fetchRetry("https://a/slow", {}, { timeout: 250, retries: 0 }), (e: ApiError) => e.code === "NETWORK");
  await assert.rejects(fetchRetry("https://a/x", {}, { budget: new Budget(50) }), (e: ApiError) => e.code === "TIMEOUT");
});
test("rate limiter blocks after the limit and resets", () => {
  for (let i = 0; i < 3; i++) assert.ok(allow("t1", 3, 1000, 0)); assert.equal(allow("t1", 3, 1000, 10), false); assert.ok(allow("t1", 3, 1000, 2000));
});
test("cache de-duplicates in-flight calls and skips caching when told", async () => {
  clearCache(); let n = 0; const f = async () => { n++; await new Promise((r) => setTimeout(r, 20)); return n; };
  const [a, b] = await Promise.all([cached("k", 1000, f), cached("k", 1000, f)]); assert.equal(a, b); assert.equal(n, 1);
  clearCache(); n = 0; await cached("k2", 1000, f, () => false); await cached("k2", 1000, f, () => false); assert.equal(n, 2);
});
