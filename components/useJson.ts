"use client";
import { useEffect, useState } from "react";

export function useJson<T>(url: string, intervalMs = 10000): T | null {
  const [data, setData] = useState<T | null>(null);
  useEffect(() => {
    let on = true;
    const load = async () => {
      try {
        const r = await fetch(url);
        if (r.ok && on) setData(await r.json());
      } catch {}
    };
    load();
    const t = setInterval(load, intervalMs);
    return () => { on = false; clearInterval(t); };
  }, [url, intervalMs]);
  return data;
}

export async function post(url: string, body: unknown) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return r.ok ? r.json() : null;
}
