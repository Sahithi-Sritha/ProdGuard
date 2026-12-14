"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";

const NAV: Record<string, { href: string; label: string }[]> = {
  manager: [
    { href: "/manager", label: "Risk Overview" },
    { href: "/manager/impact", label: "Business Impact" },
    { href: "/manager/escalations", label: "Escalations" },
  ],
  supervisor: [
    { href: "/supervisor", label: "Live Alerts" },
    { href: "/supervisor/shift", label: "Shift Board" },
  ],
  maintenance: [
    { href: "/maintenance", label: "Machine Health" },
    { href: "/maintenance/workorders", label: "Work Orders" },
  ],
};
const ROLE_LABEL: Record<string, string> = { manager: "Plant Manager", supervisor: "Supervisor", maintenance: "Maintenance" };
const SEV: Record<string, string> = { critical: "#ff5c5c", warning: "#d9a542", info: "#7170ff" };

type Ev = { id: string; h: number; kind: string; severity: string; text: string };

function fmtHour(h: number) {
  const day = Math.floor(h / 24) + 1;
  const hh = ((h % 24) + 11) % 12 + 1;
  return `Day ${day} ${hh}:00 ${h % 24 < 12 ? "AM" : "PM"}`;
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [role, setRole] = useState<string>("manager");
  const [advancing, setAdvancing] = useState(false);
  const [nowLabel, setNowLabel] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Ev[]>([]);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    const m = document.cookie.match(/role=(\w+)/);
    if (m) setRole(m[1]);
    const sb = getSupabase();
    if (sb) sb.auth.getSession().then(({ data }) => {
      if (data.session?.user.email) setUserEmail(data.session.user.email);
    });
  }, []);

  // Live event stream: poll the plant, toast the new events (role-agnostic — everyone "gets notified")
  useEffect(() => {
    let on = true;
    const load = async () => {
      try {
        const r = await fetch("/api/events");
        if (!r.ok || !on) return;
        const d = await r.json();
        setNowLabel(d.nowLabel);
        const fresh: Ev[] = d.events.filter((e: Ev) => !seen.current?.has(e.id));
        if (seen.current === null) {
          seen.current = new Set(d.events.map((e: Ev) => e.id));
          return;
        }
        if (fresh.length) {
          fresh.forEach((e: Ev) => seen.current!.add(e.id));
          setToasts((t) => [...fresh.slice(0, 3), ...t].slice(0, 4));
          fresh.slice(0, 3).forEach((e: Ev) => setTimeout(() => setToasts((t) => t.filter((x) => x.id !== e.id)), 7000));
        }
      } catch {}
    };
    load();
    const t = setInterval(load, 3000);
    return () => { on = false; clearInterval(t); };
  }, []);

  const advance = async () => {
    setAdvancing(true);
    await fetch("/api/simulate/advance", { method: "POST" });
    window.location.reload();
  };

  // Auth guard: dashboards require a Supabase session (or explicit demo cookie)
  useEffect(() => {
    if (pathname === "/login" || !isSupabaseConfigured) return;
    if (document.cookie.includes("demo=1")) return;
    getSupabase()!.auth.getSession().then(({ data }) => {
      if (!data.session) router.replace("/login");
    });
  }, [pathname, router]);

  if (pathname === "/login" || pathname === "/")
    return (
      <>
        {children}
        <Toasts toasts={toasts} />
      </>
    );

  const items = NAV[role] ?? NAV.manager;
  return (
    <>
      <header style={{ borderBottom: "1px solid var(--border-subtle)", background: "var(--panel)", position: "sticky", top: 0, zIndex: 50 }}>
        <div className="wrap" style={{ padding: "9px 24px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
          <div className="rowflex" style={{ gap: 12 }}>
            <Link href={`/${role}`} style={{ fontWeight: 590, color: "var(--ink)", fontSize: 14, letterSpacing: "-0.2px", display: "inline-flex", alignItems: "center", gap: 8 }}>
              <span style={{
                display: "inline-block", width: 8, height: 8, borderRadius: 9, background: "var(--accent)",
                boxShadow: "0 0 0 3px rgba(113,112,255,0.18)",
              }} />
              PulseGuard
            </Link>
            <span className="badge">{ROLE_LABEL[role] ?? role}</span>
            {userEmail && <span className="faint mono" style={{ fontSize: 11 }}>{userEmail}</span>}
            <span className="badge cool" title="Plant clock advances automatically every 6 seconds (simulated)">
              <span style={{ display: "inline-block", width: 6, height: 6, borderRadius: 9, background: "var(--ok)", animation: "pulse 1.5s infinite" }} />
              LIVE{nowLabel ? <span className="mono" style={{ fontWeight: 400 }}>&nbsp;· {nowLabel}</span> : ""}
            </span>
          </div>
          <nav className="nav">
            {items.map((i) => (
              <Link key={i.href} href={i.href} className={pathname === i.href ? "active" : ""}>{i.label}</Link>
            ))}
          </nav>
          <div className="rowflex" style={{ gap: 8 }}>
            <button className="btn primary" onClick={advance} disabled={advancing} title="Fast-forward the plant by 2 hours">
              {advancing ? "…" : "Fast-forward +2h"}
            </button>
            <Link href="/login" className="btn">Switch role</Link>
            <button
              className="btn"
              onClick={async () => {
                const sb = getSupabase();
                if (sb) await sb.auth.signOut();
                document.cookie = "demo=; path=/; max-age=0";
                router.push("/login");
              }}
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <div className="wrap">{children}</div>
      <Toasts toasts={toasts} />
    </>
  );
}

function Toasts({ toasts }: { toasts: Ev[] }) {
  return (
    <div style={{ position: "fixed", top: 58, right: 20, zIndex: 100, display: "flex", flexDirection: "column", gap: 8, maxWidth: 380 }}>
      {toasts.map((e) => (
        <div key={e.id} style={{
          background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8,
          padding: "10px 14px", boxShadow: "0 8px 24px rgba(0,0,0,0.5)", fontSize: 13, color: "var(--ink2)",
          display: "flex", gap: 10,
        }}>
          <span style={{ color: SEV[e.severity] ?? "var(--muted)", marginTop: 2, fontSize: 10, flexShrink: 0 }}>●</span>
          <div>
            <div className="mono" style={{ fontSize: 10.5, color: "var(--faint)", marginBottom: 2 }}>
              {SEV[e.severity]?.toUpperCase() ?? e.severity} · {e.kind.toUpperCase()} · {fmtHour(e.h)}
            </div>
            {e.text}
          </div>
        </div>
      ))}
    </div>
  );
}
