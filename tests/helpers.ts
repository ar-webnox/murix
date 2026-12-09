type H = (url: URL, init?: RequestInit) => Response | Promise<Response> | undefined;
const real = globalThis.fetch;
export function mock(handlers: [RegExp, H][]) {
  const calls: string[] = [];
  globalThis.fetch = (async (input: any, init?: RequestInit) => {
    const u = String(input instanceof URL ? input.href : input); calls.push(`${init?.method ?? "GET"} ${u}`);
    for (const [re, h] of handlers) if (re.test(u)) { const r = await h(new URL(u), init); if (r) return r; }
    return new Response("not found", { status: 404 });
  }) as typeof fetch;
  return calls;
}
export const restore = () => { globalThis.fetch = real; };
export const audio = (extra: Record<string, string> = {}) => new Response(null, { status: 200, headers: { "content-type": "audio/mpeg", "content-length": "4096", ...extra } });
export const json = (o: unknown, status = 200) => Response.json(o, { status });
export const hang = (_u: URL, init?: RequestInit) => new Promise<Response>((_, rej) => init?.signal?.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError"))));
