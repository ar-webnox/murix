import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env";
/** Signed URLs let /api/audio serve only files MURIX itself verified (it is not an open proxy). */
const TTL_S = 48 * 3600;
const MIN_LEN = 16;
/** Preferred name MURIX_SIGNING_SECRET; the pre-rename MUSIO_SIGNING_SECRET is still honoured. In production a missing or too-short secret disables the proxy. */
export const signingSecretInfo = () => {
  const v = env("MURIX_SIGNING_SECRET") || env("MUSIO_SIGNING_SECRET");
  if (process.env.NODE_ENV !== "production") return { secret: v || "dev-only-secret", state: v ? "set" : "dev-default" } as const;
  return v.length >= MIN_LEN ? { secret: v, state: "set" } as const : { secret: "", state: v ? "too-short" : "missing" } as const;
};
const secret = () => signingSecretInfo().secret;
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
