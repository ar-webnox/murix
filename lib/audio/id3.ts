const enc = new TextEncoder();
const u16 = (s: string) => { const b = new Uint8Array(2 + s.length * 2); b[0] = 0xff; b[1] = 0xfe; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); b[2 + i * 2] = c & 255; b[3 + i * 2] = c >> 8; } return b; };
const cat = (...p: Uint8Array[]) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };
const frame = (id: string, body: Uint8Array) => { const h = new Uint8Array(10); h.set(enc.encode(id)); new DataView(h.buffer).setUint32(4, body.length); return cat(h, body); };
const text = (id: string, s: string) => frame(id, cat(Uint8Array.of(1), u16(s)));
export type Id3Input = { title: string; artist?: string; comment?: string; copyright?: string; url?: string; encodedBy?: string; art?: { mime: "image/jpeg" | "image/png"; data: Uint8Array } };
/** Builds an ID3v2.3 tag (UTF-16 text, COMM, WOAS, APIC front cover). */
export function buildId3(t: Id3Input): Uint8Array {
  const f: Uint8Array[] = [text("TIT2", t.title)];
  if (t.artist) f.push(text("TPE1", t.artist));
  if (t.copyright) f.push(text("TCOP", t.copyright));
  if (t.encodedBy) f.push(text("TENC", t.encodedBy));
  if (t.comment) f.push(frame("COMM", cat(Uint8Array.of(1), enc.encode("eng"), Uint8Array.of(0xff, 0xfe, 0, 0), u16(t.comment))));
  if (t.url && /^[\x21-\x7e]+$/.test(t.url)) f.push(frame("WOAS", enc.encode(t.url)));
  if (t.art) f.push(frame("APIC", cat(Uint8Array.of(0), enc.encode(t.art.mime), Uint8Array.of(0, 3, 0), t.art.data)));
  const body = cat(...f), n = body.length;
  const head = Uint8Array.of(0x49, 0x44, 0x33, 3, 0, 0, (n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127);
  return cat(head, body);
}
/** Removes a leading ID3v2 tag so the new one replaces it. */
export function stripId3v2(b: Uint8Array): Uint8Array {
  if (b.length > 10 && b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) {
    const size = ((b[6] & 127) << 21) | ((b[7] & 127) << 14) | ((b[8] & 127) << 7) | (b[9] & 127);
    return b.subarray(Math.min(b.length, 10 + size + (b[5] & 0x10 ? 10 : 0)));
  }
  return b;
}
export const withId3 = (audio: Uint8Array, tag: Uint8Array) => cat(tag, stripId3v2(audio));
export const looksMp3 = (b: Uint8Array) => { const a = stripId3v2(b); return a.length > 4 && a[0] === 0xff && (a[1] & 0xe0) === 0xe0; };
export const imageMime = (b: Uint8Array): "image/jpeg" | "image/png" | null =>
  b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? "image/jpeg" : b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 ? "image/png" : null;
