import type { Candidate, VerifiedTrack } from "../types";
import type { Budget } from "./http";
import { isAllowedImageUrl, verifyAudio } from "./safe-url";
import { signUrl } from "./sign";
/** Returns only candidates whose file was just confirmed to exist as audio. Unverified tracks are never exposed. */
export async function verifyMany(c: Candidate[], b: Budget): Promise<VerifiedTrack[]> {
  const out = await Promise.all(c.map(async (x) => {
    const v = await verifyAudio(x.fileUrl, b);
    return v.ok ? ({ ...x, verified: true, mime: v.mime!, bytes: v.bytes, fileSig: signUrl(x.fileUrl), artSig: x.artworkUrl && isAllowedImageUrl(x.artworkUrl) ? signUrl(x.artworkUrl) : undefined } as VerifiedTrack) : null;
  }));
  return out.filter((x): x is VerifiedTrack => !!x);
}
