import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { proxyAudio, LIMITS } from "@/lib/server/proxy";
import { signUrl, checkSig } from "@/lib/server/sign";
import { GET as audioGET } from "@/app/api/audio/route";
const real = globalThis.fetch; afterEach(() => { globalThis.fetch = real; });
let n = 0; const ip = () => ({ "x-forwarded-for": `7.7.${Math.floor(n / 250)}.${n++ % 250}` });
const U = "https://archive.org/download/x/a.mp3";
const req = (u: string, s = signUrl(u)!, kind = "audio") => new Request(`http://x/api/audio?kind=${kind}&u=${encodeURIComponent(u)}&s=${encodeURIComponent(s)}`, { headers: ip() });
const up = (b: BodyInit | null, h: Record<string, string>, status = 200) => (async () => new Response(b, { status, headers: h })) as typeof fetch;

test("signatures: valid, tampered, expired and cross-URL are handled", () => {
  const s = signUrl(U, 0)!; assert.ok(checkSig(U, s, 1000)); assert.equal(checkSig(U + "x", s, 1000), false); assert.equal(checkSig(U, s, 49 * 3600 * 1000), false); assert.equal(checkSig(U, "garbage", 0), false); assert.equal(checkSig(U, s.slice(0, -2) + "AA", 0), false);
});
test("proxy streams verified audio with safe headers", async () => {
  globalThis.fetch = up(new Uint8Array(100), { "content-type": "audio/mpeg", "content-length": "100" });
  const r = await proxyAudio(req(U)); assert.equal(r.status, 200); assert.equal((await r.arrayBuffer()).byteLength, 100);
  assert.equal(r.headers.get("cache-control"), "private, no-store"); assert.equal(r.headers.get("x-content-type-options"), "nosniff"); assert.match(r.headers.get("content-security-policy")!, /sandbox/); assert.match(r.headers.get("content-disposition")!, /attachment/);
});
test("proxy rejects bad signature, disallowed hosts, bad kinds and wrong content types", async () => {
  globalThis.fetch = up(new Uint8Array(1), { "content-type": "audio/mpeg" });
  assert.equal((await proxyAudio(req(U, "1.bad"))).status, 403); assert.equal((await proxyAudio(req("https://evil.com/a.mp3", "x"))).status, 400); assert.equal((await proxyAudio(req("http://127.0.0.1/a.mp3", "x"))).status, 400);
  assert.equal((await proxyAudio(req(U, undefined, "video"))).status, 400); assert.equal((await proxyAudio(req(U, "0.x"))).status, 403);
  globalThis.fetch = up("<html>", { "content-type": "text/html" }); assert.equal((await proxyAudio(req(U))).status, 415);
  globalThis.fetch = up(new Uint8Array(1), { "content-type": "image/svg+xml" }); assert.equal((await proxyAudio(req("https://archive.org/services/img/x", undefined, "image"))).status, 415);
});
test("proxy enforces size caps (declared and streamed) and upstream errors", async () => {
  globalThis.fetch = up(new Uint8Array(1), { "content-type": "audio/mpeg", "content-length": String(LIMITS.audio + 1) }); assert.equal((await proxyAudio(req(U))).status, 413);
  globalThis.fetch = up(new Uint8Array(LIMITS.image + 10), { "content-type": "image/png" });
  const r = await proxyAudio(req("https://archive.org/services/img/x", undefined, "image")); await assert.rejects(r.arrayBuffer());
  globalThis.fetch = up("x", { "content-type": "audio/mpeg" }, 404); assert.equal((await proxyAudio(req(U))).status, 502);
});
test("proxy re-checks every redirect hop", async () => {
  globalThis.fetch = (async (u: any) => String(u).includes("archive.org/download") ? new Response(null, { status: 302, headers: { location: "http://169.254.169.254/x" } }) : new Response("no")) as typeof fetch;
  assert.equal((await proxyAudio(req(U))).status, 400);
  globalThis.fetch = (async (u: any) => String(u).includes("/download/") ? new Response(null, { status: 302, headers: { location: "https://ia800.us.archive.org/f.mp3" } }) : new Response(new Uint8Array(5), { headers: { "content-type": "audio/mpeg" } })) as typeof fetch;
  assert.equal((await proxyAudio(req(U))).status, 200);
});
test("proxy is disabled without a signing secret in production and rate limited", async () => {
  const env = process.env.NODE_ENV; (process.env as any).NODE_ENV = "production"; delete process.env.MURIX_SIGNING_SECRET; delete process.env.MUSIO_SIGNING_SECRET;
  try { assert.equal(signUrl(U), undefined); const r = await audioGET(new Request(`http://x/api/audio?kind=audio&u=${encodeURIComponent(U)}&s=1.x`, { headers: ip() })); assert.equal(r.status, 503); assert.equal((await r.json()).error.code, "PROXY_DISABLED"); }
  finally { (process.env as any).NODE_ENV = env; }
  globalThis.fetch = up(new Uint8Array(1), { "content-type": "audio/mpeg" }); const h = { "x-forwarded-for": "6.6.6.6" }; let last = 200;
  for (let i = 0; i < 17; i++) last = (await proxyAudio(new Request(req(U).url, { headers: h }))).status; assert.equal(last, 429);
});
test("production security headers include a strict CSP", async () => {
  const env = process.env.NODE_ENV; (process.env as any).NODE_ENV = "production";
  // @ts-ignore plain JS module
  const { securityHeaders } = await import("../next.config.mjs"); (process.env as any).NODE_ENV = env;
  const h = Object.fromEntries(securityHeaders.map((x: any) => [x.key, x.value]));
  assert.match(h["Content-Security-Policy"], /frame-ancestors 'none'/); assert.match(h["Content-Security-Policy"], /object-src 'none'/); assert.match(h["Content-Security-Policy"], /connect-src 'self' https:\/\/archive\.org https:\/\/\*\.archive\.org/);
  assert.doesNotMatch(h["Content-Security-Policy"], /unsafe-eval/); assert.equal(h["X-Frame-Options"], "DENY"); assert.equal(h["X-Content-Type-Options"], "nosniff");
});
