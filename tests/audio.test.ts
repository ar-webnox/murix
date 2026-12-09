import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { safeFilename } from "@/lib/audio/filename";
import { policy } from "@/lib/audio/policy";
import { buildId3, stripId3v2, withId3, looksMp3 } from "@/lib/audio/id3";
import { encodeMp3, type PCM } from "@/lib/audio/encode";
import { runDownload, DownloadError, type Progress } from "@/lib/audio/pipeline";
import { JobManager } from "@/lib/audio/jobs";
import type { VerifiedTrack } from "@/lib/types";
const real = globalThis.fetch; afterEach(() => { globalThis.fetch = real; });
const sine = (sec = 1, rate = 44100): PCM => ({ sampleRate: rate, channels: [Float32Array.from({ length: sec * rate }, (_, i) => Math.sin((2 * Math.PI * 440 * i) / rate) * 0.5)] });
const PNG = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"));
const track = (o: Partial<VerifiedTrack> = {}): VerifiedTrack => ({ id: "t1", source: "internet-archive", sourceName: "Internet Archive", title: "Sunrise", artist: "Free Artist", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/", landingUrl: "https://archive.org/details/x", fileUrl: "https://archive.org/download/x/a.mp3", artworkUrl: "https://archive.org/services/img/x", verified: true, mime: "audio/mpeg", fileSig: "1.sig", artSig: "1.sig", ...o });
const ok = (b: Uint8Array, type: string) => new Response(b as BodyInit, { status: 200, headers: { "content-type": type, "content-length": String(b.length) } });
const run = (t: VerifiedTrack, extra: object = {}) => { const events: Progress[] = []; const ac = new AbortController(); return { events, ac, p: runDownload(t, { signal: ac.signal, onProgress: (e) => events.push(e), quality: 128, ...extra }) }; };
const frames = (tag: Uint8Array) => { const out: string[] = []; let i = 10; while (i < tag.length) { out.push(Buffer.from(tag.subarray(i, i + 4)).toString()); i += 10 + new DataView(tag.buffer, tag.byteOffset + i + 4, 4).getUint32(0); } return out; };
let mp3: Uint8Array; const getMp3 = async () => (mp3 ??= await encodeMp3(sine(1), 128));

test("safeFilename removes illegal characters, reserved names and overlong text", () => {
  assert.equal(safeFilename("AC/DC", 'Who: "Made" Who?', "mp3"), "AC DC - Who Made Who.mp3");
  assert.equal(safeFilename(undefined, "con", "mp3"), "_con.mp3"); assert.equal(safeFilename("", "  ...  ", "mp3"), "track.mp3");
  assert.ok(safeFilename("a".repeat(300), "b", "mp3").length <= 124); assert.equal(safeFilename("Björk", "Jóga", "ogg"), "Björk - Jóga.ogg");
});
test("policy: modifies only clearly permitted licenses", () => {
  for (const l of ["CC BY 4.0", "CC BY-SA 3.0", "CC BY-NC 3.0", "CC0", "Public Domain"]) assert.equal(policy(l).modify, true, l);
  for (const l of ["CC BY-ND 4.0", "CC BY-NC-ND 3.0", "Unknown license", "CC", "All rights reserved"]) assert.equal(policy(l).modify, false, l);
});
test("ID3: valid header/frames, replaces existing tag, keeps audio bytes intact", async () => {
  const a = await getMp3(), tag = buildId3({ title: "Tïtle ✓", artist: "Ärtist", comment: "CC BY", url: "https://archive.org/details/x", art: { mime: "image/png", data: PNG } });
  assert.deepEqual(frames(tag), ["TIT2", "TPE1", "COMM", "WOAS", "APIC"]);
  const size = ((tag[6] & 127) << 21) | ((tag[7] & 127) << 14) | ((tag[8] & 127) << 7) | (tag[9] & 127); assert.equal(size, tag.length - 10);
  const once = withId3(a, tag), twice = withId3(once, tag);
  assert.deepEqual(stripId3v2(once), a); assert.deepEqual(twice, once); assert.ok(looksMp3(once) && looksMp3(a)); assert.equal(buildId3({ title: "x", url: "https://ü.com" }).length < 60, true);
});
test("encodeMp3 produces MP3 frames, reports monotonic progress and can be cancelled", async () => {
  const seen: number[] = []; const a = await encodeMp3(sine(2), 192, { onProgress: (f) => seen.push(f) });
  assert.ok(looksMp3(a)); assert.ok(a.length > 40000 && a.length < 60000); assert.ok(seen.every((v, i) => !i || v >= seen[i - 1]) && seen.at(-1) === 1);
  const ac = new AbortController(); await assert.rejects(encodeMp3(sine(20), 128, { signal: ac.signal, onProgress: (f) => f > 0.1 && ac.abort() }), (e: Error) => e.name === "AbortError");
  await assert.rejects(encodeMp3({ channels: [new Float32Array(10)], sampleRate: 12345 }, 128), /sample rate/);
});
test("pipeline: MP3 passthrough is tagged with artwork, audio untouched, progress ends at 100", async () => {
  const a = await getMp3(); globalThis.fetch = (async (u: any) => (String(u).includes("services/img") ? ok(PNG, "image/png") : ok(a, "audio/mpeg"))) as typeof fetch;
  const { p, events } = run(track()); const r = await p;
  const bytes = new Uint8Array(await r.blob.arrayBuffer());
  assert.equal(r.filename, "Free Artist - Sunrise.mp3"); assert.ok(r.tagged && !r.converted); assert.deepEqual(stripId3v2(bytes), a); assert.deepEqual(frames(bytes.subarray(0, 10 + (((bytes[6] & 127) << 21) | ((bytes[7] & 127) << 14) | ((bytes[8] & 127) << 7) | (bytes[9] & 127)))).includes("APIC"), true);
  assert.ok(events.every((e, i) => !i || e.pct >= events[i - 1].pct - 0) && events.at(-1)!.pct === 100); assert.match(r.note!, /no re-encoding/);
});
test("pipeline: non-MP3 is converted to MP3 and tagged", async () => {
  globalThis.fetch = (async (u: any) => (String(u).includes("services/img") ? ok(PNG, "image/png") : ok(Uint8Array.from([0x4f, 0x67, 0x67, 0x53, 1, 2, 3]), "audio/ogg"))) as typeof fetch;
  const { p, events } = run(track({ mime: "audio/ogg", fileUrl: "https://archive.org/download/x/a.ogg" }), { deps: { decode: async () => sine(1) } }); const r = await p;
  assert.ok(r.converted && r.tagged); assert.equal(r.filename, "Free Artist - Sunrise.mp3"); assert.ok(looksMp3(new Uint8Array(await r.blob.arrayBuffer())));
  assert.ok(events.some((e) => e.stage === "converting") && events.some((e) => e.stage === "tagging"));
});
test("pipeline: NoDerivatives and unknown licenses are never converted or tagged", async () => {
  const a = await getMp3(), ogg = Uint8Array.from([0x4f, 0x67, 0x67, 0x53, 9, 9]);
  globalThis.fetch = (async (u: any) => (String(u).endsWith(".ogg") ? ok(ogg, "audio/ogg") : ok(a, "audio/mpeg"))) as typeof fetch;
  let r = await run(track({ license: "CC BY-ND 4.0", mime: "audio/ogg", fileUrl: "https://archive.org/x.ogg" }), { deps: { decode: async () => { throw new Error("must not decode"); } } }).p;
  assert.ok(!r.converted && !r.tagged && r.filename.endsWith(".ogg") && /NoDerivatives/.test(r.note!)); assert.deepEqual(new Uint8Array(await r.blob.arrayBuffer()), ogg);
  r = await run(track({ license: "Unknown license" })).p; assert.ok(!r.tagged); assert.deepEqual(new Uint8Array(await r.blob.arrayBuffer()), a);
});
test("pipeline: decode failure falls back to the original file with a clear note", async () => {
  globalThis.fetch = (async () => ok(Uint8Array.from([0x4f, 0x67, 0x67, 0x53, 1]), "audio/ogg")) as typeof fetch;
  const r = await run(track({ mime: "audio/ogg", artworkUrl: undefined }), { deps: { decode: async () => { throw new Error("nope"); } } }).p;
  assert.ok(!r.converted && r.filename.endsWith(".ogg") && /couldn't convert/.test(r.note!));
});
test("pipeline: CORS/network failure falls back to the signed proxy; HTTP errors do not; no signature -> NO_ROUTE", async () => {
  const a = await getMp3(), urls: string[] = [];
  globalThis.fetch = (async (u: any) => { urls.push(String(u)); if (String(u).startsWith("https://")) throw new TypeError("Failed to fetch"); return ok(a, "audio/mpeg"); }) as typeof fetch;
  await run(track({ artworkUrl: undefined })).p; assert.match(urls[1], /^\/api\/audio\?kind=audio&u=.*&s=1\.sig$/);
  globalThis.fetch = (async () => new Response("x", { status: 500 })) as typeof fetch;
  await assert.rejects(run(track()).p, (e: DownloadError) => e.code === "HTTP");
  globalThis.fetch = (async () => { throw new TypeError("cors"); }) as typeof fetch;
  await assert.rejects(run(track({ fileSig: undefined })).p, (e: DownloadError) => e.code === "NO_ROUTE");
});
test("pipeline: artwork failure never fails the download", async () => {
  const a = await getMp3(); globalThis.fetch = (async (u: any) => (String(u).includes("services/img") ? new Response("x", { status: 404 }) : ok(a, "audio/mpeg"))) as typeof fetch;
  const r = await run(track()).p; assert.ok(r.tagged); const bytes = new Uint8Array(await r.blob.arrayBuffer()); assert.ok(!frames(bytes.subarray(0, 10 + (((bytes[6] & 127) << 21) | ((bytes[7] & 127) << 14) | ((bytes[8] & 127) << 7) | (bytes[9] & 127)))).includes("APIC"));
});
test("pipeline: size caps (header and streamed) and mid-download cancellation", async () => {
  globalThis.fetch = (async () => new Response(null, { status: 200, headers: { "content-type": "audio/mpeg", "content-length": String(31 * 1024 * 1024) } })) as typeof fetch;
  await assert.rejects(run(track()).p, (e: DownloadError) => e.code === "TOO_LARGE");
  let sent = 0; globalThis.fetch = (async () => new Response(new ReadableStream({ pull(c) { if (sent++ > 40) return c.close(); c.enqueue(new Uint8Array(1024 * 1024)); } }), { headers: { "content-type": "audio/mpeg" } })) as typeof fetch;
  await assert.rejects(run(track()).p, (e: DownloadError) => e.code === "TOO_LARGE");
  globalThis.fetch = (async () => new Response(new ReadableStream({ async pull(c) { await new Promise((r) => setTimeout(r, 20)); c.enqueue(new Uint8Array(1000)); } }), { headers: { "content-type": "audio/mpeg" } })) as typeof fetch;
  const { p, ac } = run(track()); setTimeout(() => ac.abort(), 80); await assert.rejects(p, (e: Error) => e.name === "AbortError");
});
test("JobManager: duplicate prevention, concurrency cap, cancel, errors, completion", async () => {
  const m = new JobManager(2), res: ((v: any) => void)[] = [], rej: ((e: any) => void)[] = [], signals: AbortSignal[] = [];
  const mk = () => ({ signal }: any) => { signals.push(signal); return new Promise<any>((a, b) => { res.push(a); rej.push(b); }); };
  let done = 0; assert.equal(m.start("a", mk(), () => done++), "started"); assert.equal(m.start("a", mk()), "duplicate");
  assert.equal(m.start("b", mk()), "started"); assert.equal(m.start("c", mk()), "busy"); assert.equal(m.activeCount(), 2);
  m.cancel("b"); assert.ok(signals[1].aborted); assert.equal(m.get("b")!.stage, "cancelled"); assert.equal(m.start("c", mk()), "started");
  res[0]({ filename: "f.mp3", note: "n" }); await new Promise((r) => setTimeout(r, 0)); assert.equal(m.get("a")!.stage, "done"); assert.equal(done, 1);
  rej[2](new DownloadError("HTTP", "boom")); await new Promise((r) => setTimeout(r, 0)); assert.deepEqual([m.get("c")!.stage, m.get("c")!.error], ["error", "boom"]);
  res[1]({ filename: "late" }); await new Promise((r) => setTimeout(r, 0)); assert.equal(m.get("b")!.stage, "cancelled"); // late result of a cancelled job is ignored
  assert.equal(m.start("a", mk()), "started"); // finished jobs can be re-run
});
