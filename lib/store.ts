"use client";
import { useCallback, useEffect, useState } from "react";
/** Local-storage state. Data saved by the earlier "musio:" keys is read once and carried over to "murix:". */
export function useLocal<T>(key: string, init: T) {
  const [v, setV] = useState<T>(init);
  const [ready, setReady] = useState(false);
  useEffect(() => { try { const r = localStorage.getItem(key) ?? localStorage.getItem(key.replace(/^murix:/, "musio:")); if (r) setV(JSON.parse(r)); } catch {} setReady(true); }, [key]);
  const set = useCallback((n: T | ((p: T) => T)) => setV((p) => { const x = typeof n === "function" ? (n as (p: T) => T)(p) : n; try { localStorage.setItem(key, JSON.stringify(x)); } catch {} return x; }), [key]);
  return [v, set, ready] as const;
}
