export type PCM = { channels: Float32Array[]; sampleRate: number };
const RATES = [8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000];
export const abortError = () => new DOMException("Aborted", "AbortError");
const tick = () => new Promise<void>((r) => setTimeout(r, 0));
const i16 = (f: Float32Array, s: number, e: number) => { const a = new Int16Array(e - s); for (let i = 0; i < a.length; i++) { const v = Math.max(-1, Math.min(1, f[s + i])); a[i] = v < 0 ? v * 0x8000 : v * 0x7fff; } return a; };
/** Chunked MP3 encoder (lamejs, loaded on demand). Yields to the UI and honours cancellation. */
export async function encodeMp3(pcm: PCM, kbps: number, o: { signal?: AbortSignal; onProgress?: (f: number) => void } = {}): Promise<Uint8Array> {
  if (!RATES.includes(pcm.sampleRate)) throw new Error(`Unsupported sample rate ${pcm.sampleRate}`);
  if (!pcm.channels.length || !pcm.channels[0].length) throw new Error("No audio data");
  const { Mp3Encoder } = await import("@breezystack/lamejs");
  const ch = Math.min(2, pcm.channels.length), n = pcm.channels[0].length, STEP = 1152 * 16;
  const enc = new Mp3Encoder(ch, pcm.sampleRate, kbps), out: Uint8Array[] = [];
  const push = (b: Int8Array | Uint8Array) => { if (b.length) out.push(new Uint8Array(b.buffer, b.byteOffset, b.length)); };
  for (let i = 0, k = 0; i < n; i += STEP, k++) {
    if (o.signal?.aborted) throw abortError();
    const e = Math.min(n, i + STEP), l = i16(pcm.channels[0], i, e);
    push(ch === 2 ? enc.encodeBuffer(l, i16(pcm.channels[1], i, e)) : enc.encodeBuffer(l));
    o.onProgress?.(e / n);
    if (k % 4 === 3) await tick();
  }
  push(enc.flush());
  const res = new Uint8Array(out.reduce((s, b) => s + b.length, 0)); let p = 0; for (const b of out) { res.set(b, p); p += b.length; }
  return res;
}
