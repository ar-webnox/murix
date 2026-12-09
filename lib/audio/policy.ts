/** Decides whether MURIX may modify (re-encode / tag) a file. Anything unclear is delivered untouched. */
export type Policy = { modify: boolean; reason?: string };
export function policy(license: string): Policy {
  const l = license.trim();
  if (/^(CC0|Public Domain)/i.test(l)) return { modify: true };
  if (!/^CC\s+[A-Z]/i.test(l)) return { modify: false, reason: "its license isn't clear enough to modify" };
  if (/(^|[-\s])ND(\s|$)/i.test(l)) return { modify: false, reason: "its license (NoDerivatives) doesn't allow changes" };
  return { modify: true };
}
