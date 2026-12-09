import type { PCM } from "./encode";
/** Browser decode via Web Audio (works for OGG/FLAC/WAV/M4A where the browser supports them). */
export async function decodeToPcm(buf: ArrayBuffer): Promise<PCM> {
  const AC = (globalThis as any).AudioContext || (globalThis as any).webkitAudioContext;
  if (!AC) throw new Error("This browser can't decode audio.");
  let ctx: AudioContext; try { ctx = new AC({ sampleRate: 44100 }); } catch { ctx = new AC(); }
  try {
    const ab: AudioBuffer = await new Promise((res, rej) => ctx.decodeAudioData(buf, res, rej)); // callback form for older Safari
    return { channels: Array.from({ length: Math.min(2, ab.numberOfChannels) }, (_, i) => ab.getChannelData(i)), sampleRate: ab.sampleRate };
  } finally { ctx.close?.(); }
}
