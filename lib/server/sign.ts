import { createHmac, timingSafeEqual } from "node:crypto";
/** Signed URLs let /api/audio serve only files MURIX itself verified (it is not an open proxy). */
const TTL_S = 48 * 3600;
const secret = () => process.env.MURIX_SIGNING_SECRET || process.env.MUSIO_SIGNING_SECRET /* pre-rename name, still honoured */ || (process.env.NODE_ENV !== "production" ? "dev-only-secret" : "");
export const signingEnabled = () => !!secret();
const mac = (exp: number, url: string) => createHmac("sha256", secret()).update(`${exp}.${url}`).digest("base64url");
export function signUrl(url: string, now = Date.now()): string | undefined {
  if (!secret()) return undefined;
  const exp = Math.floor(now / 1000) + TTL_S; return `${exp}.${mac(exp, url)}`;
}
export function checkSig(url: string, sig: string, now = Date.now()): boolean {
  if (!secret()) return false;
  const [e, m] = sig.split("."); const exp = Number(e);
  if (!exp || !m || exp < Math.floor(now / 1000)) return false;
  const a = Buffer.from(m), b = Buffer.from(mac(exp, url));
  return a.length === b.length && timingSafeEqual(a, b);
}
