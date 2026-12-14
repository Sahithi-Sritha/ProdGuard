"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";

const ROLES = [
  { id: "manager", name: "Plant Manager", desc: "Portfolio risk heatmap, business-impact ranking, escalations and 24h trends.", home: "/manager", tag: "Decide & prioritize" },
  { id: "supervisor", name: "Production Supervisor", desc: "Live alert feed with recommended actions — acknowledge, work, escalate.", home: "/supervisor", tag: "Act now" },
  { id: "maintenance", name: "Maintenance Team", desc: "Machine health ranking, anomaly flags, equipment-stress trends and work orders.", home: "/maintenance", tag: "Fix & inspect" },
];

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [authed, setAuthed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);

  // Already signed in? Go straight to role pick.
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => {
      if (data.session) {
        setAuthed(true);
        const m = document.cookie.match(/role=(\w+)/);
        if (m) setPicked(m[1]);
      }
    });
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null); setNotice(null); setBusy(true);
    const sb = getSupabase();
    if (!sb) { setBusy(false); return; }
    try {
      if (mode === "signin") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) setError(error.message);
        else setAuthed(true);
      } else {
        const { data, error } = await sb.auth.signUp({ email, password });
        if (error) setError(error.message);
        else if (data.session) setAuthed(true);
        else setNotice("Account created — check your inbox to confirm the email, then sign in.");
      }
    } finally {
      setBusy(false);
    }
  };

  const enterDemo = () => {
    document.cookie = "demo=1; path=/; max-age=86400";
    setAuthed(true);
  };

  const pickRole = (r: (typeof ROLES)[number]) => {
    setPicked(r.id);
    document.cookie = `role=${r.id}; path=/; max-age=86400`;
    router.push(r.home);
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ width: "100%", maxWidth: 520 }}>
        <Link href="/" style={{ display: "inline-flex", alignItems: "center", gap: 9, marginBottom: 22 }}>
          <span style={{ width: 9, height: 9, borderRadius: 9, background: "var(--accent)", boxShadow: "0 0 0 3px rgba(113,112,255,0.16)", display: "inline-block" }} />
          <b style={{ color: "var(--ink)", fontSize: 14.5, letterSpacing: "-0.2px" }}>PulseGuard</b>
          <span className="faint" style={{ fontSize: 12 }}>· Production Disruption Early Warning</span>
        </Link>

        {!authed ? (
          <>
            <h1 style={{ fontSize: 26, fontWeight: 510, letterSpacing: "-0.6px", color: "var(--ink)", marginBottom: 6 }}>
              {mode === "signin" ? "Sign in to the plant" : "Create your account"}
            </h1>
            <p className="muted" style={{ fontSize: 13.5, marginBottom: 20 }}>
              Authentication is handled by Supabase{isSupabaseConfigured ? "." : " — configure it to enable accounts (see below)."}
            </p>

            {isSupabaseConfigured ? (
              <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <label className="faint" style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.06em" }}>Email</label>
                <input
                  type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@plant.com"
                  style={inputStyle}
                />
                <label className="faint" style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.06em" }}>Password</label>
                <input
                  type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  style={inputStyle}
                />
                {error && <p style={{ color: "var(--bad)", fontSize: 13 }}>{error}</p>}
                {notice && <p style={{ color: "var(--ok)", fontSize: 13 }}>{notice}</p>}
                <button className="btn primary" disabled={busy} style={{ justifyContent: "center", minHeight: 36, marginTop: 4 }}>
                  {busy ? "…" : mode === "signin" ? "Sign in" : "Create account"}
                </button>
                <button type="button" className="btn" style={{ justifyContent: "center" }} onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(null); setNotice(null); }}>
                  {mode === "signin" ? "No account? Sign up" : "Have an account? Sign in"}
                </button>
              </form>
            ) : (
              <div className="alertcard" style={{ marginBottom: 12 }}>
                <p style={{ fontSize: 13.5, color: "var(--ink2)" }}>
                  Supabase isn't configured on this deployment, so the plant is open in <b>demo mode</b>.
                </p>
                <p className="faint mono" style={{ fontSize: 11.5, margin: "8px 0 12px" }}>
                  Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to enable accounts.
                </p>
                <button className="btn primary" onClick={enterDemo} style={{ minHeight: 34 }}>Enter demo plant →</button>
              </div>
            )}
          </>
        ) : (
          <>
            <h1 style={{ fontSize: 26, fontWeight: 510, letterSpacing: "-0.6px", color: "var(--ink)", marginBottom: 6 }}>
              Choose your station
            </h1>
            <p className="muted" style={{ fontSize: 13.5, marginBottom: 20 }}>
              Same plant, three lenses. You can switch roles at any time from the top bar.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {ROLES.map((r) => (
                <button
                  key={r.id}
                  onClick={() => pickRole(r)}
                  className="btn"
                  style={{
                    justifyContent: "space-between", width: "100%", padding: "13px 16px", minHeight: 0,
                    background: picked === r.id ? "rgba(113,112,255,0.08)" : "rgba(255,255,255,0.02)",
                    borderColor: picked === r.id ? "rgba(113,112,255,0.5)" : "var(--border-subtle)",
                    textAlign: "left", alignItems: "flex-start", display: "flex",
                  }}
                >
                  <span>
                    <span style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                      <b style={{ color: "var(--ink)", fontWeight: 590, fontSize: 14 }}>{r.name}</b>
                      <span className="badge" style={{ transform: "translateY(-1px)" }}>{r.tag}</span>
                    </span>
                    <span style={{ display: "block", color: "var(--muted)", fontSize: 13, marginTop: 3, fontWeight: 400 }}>{r.desc}</span>
                  </span>
                  <span style={{ color: "var(--faint)", marginTop: 2 }}>→</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  background: "rgba(255,255,255,0.02)",
  border: "1px solid var(--border)",
  borderRadius: 6,
  padding: "9px 12px",
  color: "var(--ink)",
  fontSize: 14,
  outline: "none",
  minHeight: 38,
};
