"use client";

const LEVEL_COLOR: Record<string, string> = {
  low: "#10b981", medium: "#d9a542", high: "#e06c5f", critical: "#ff5c5c",
};

export function ScoreChip({ score, level }: { score: number; level: string }) {
  return <span className={`chip lvl-${level}`}>{score}</span>;
}

export function LevelDot({ level }: { level: string }) {
  return (
    <span
      style={{
        display: "inline-block", width: 7, height: 7, borderRadius: 9,
        background: LEVEL_COLOR[level] ?? "#8a8f98", marginRight: 8, flexShrink: 0,
      }}
    />
  );
}

export function Sparkline({ data, w = 130, h = 34, color = "#7170ff" }: { data: number[]; w?: number; h?: number; color?: string }) {
  if (!data || data.length < 2) return <span className="faint">–</span>;
  const max = Math.max(...data, 1), min = Math.min(...data, 0);
  const pts = data.map((v, i) => `${((i / (data.length - 1)) * w).toFixed(1)},${(h - 3 - ((v - min) / (max - min || 1)) * (h - 6)).toFixed(1)}`).join(" ");
  return (
    <svg width={w} height={h} style={{ display: "block" }}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" opacity="0.9" />
    </svg>
  );
}

export function ContributionBars({ contributions }: { contributions: { key: string; label: string; value: number; weight: number }[] }) {
  const sorted = [...contributions].sort((a, b) => b.value * b.weight - a.value * a.weight);
  return (
    <div>
      {sorted.map((c) => {
        const pts = Math.round(c.value * c.weight * 100);
        const col = c.value > 0.7 ? "var(--bad)" : c.value > 0.4 ? "var(--warn)" : "var(--ok)";
        return (
          <div key={c.key} style={{ display: "grid", gridTemplateColumns: "150px 1fr 46px", gap: 10, alignItems: "center", padding: "3px 0" }}>
            <span style={{ fontSize: 12, color: "var(--muted)" }}>{c.label}</span>
            <div className="bar"><i style={{ width: `${Math.round(c.value * 100)}%`, background: col, opacity: 0.85 }} /></div>
            <span className="mono" style={{ fontSize: 11, color: pts > 0 ? "var(--ink2)" : "var(--faint)", textAlign: "right" }}>{pts}</span>
          </div>
        );
      })}
    </div>
  );
}

export function KPI({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="kpi">
      <div className="l">{label}</div>
      <div className="v">{value}</div>
      {sub ? <div>{sub}</div> : null}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const hot = status === "NEW" || status === "ESCALATED";
  const cool = status === "RESOLVED";
  return <span className={`badge ${hot ? "hot" : cool ? "cool" : ""}`}>{status}</span>;
}

export function usd(n: number) {
  return "$" + n.toLocaleString();
}
