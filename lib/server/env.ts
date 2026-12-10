/** Reads an environment variable the way people actually paste them into dashboards: trims whitespace/newlines, strips wrapping quotes, ignores placeholders. */
export function env(name: string): string {
  let v = (process.env[name] ?? "").trim();
  if (/^(["'`]).*\1$/s.test(v)) v = v.slice(1, -1).trim();
  if (/^(your[_-]|xxx|changeme|replace|<)/i.test(v)) return "";
  return v;
}
