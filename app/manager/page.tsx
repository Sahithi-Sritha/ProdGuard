"use client";
import Link from "next/link";
import { useJson } from "@/components/useJson";
import { KPI, ScoreChip, Sparkline, LevelDot, usd } from "@/components/ui";

const SEV: Record<string, string> = { critical: "#e06c5f", warning: "#d9a542", info: "#7170ff" };
type Ev = { id: string; h: number; kind: string; severity: string; text: string };
function evHour(h: number) { return `Day ${Math.floor(h / 24) + 1} ${((h % 24) + 11) % 12 + 1}:00 ${h % 24 < 12 ? "AM" : "PM"}`; }

type RiskLite = { id: string; subjectName: string; score: number; level: string; impactUSD: number; history: { h: number; score: number }[] };
type Plant = {
  now: number; nowLabel: string; targetAttainment: number; avgLineRisk: number;
  openAlerts: number; escalations: number;
  heatmap: { lineId: string; cells: { h: number; score: number }[] }[];
  risks: RiskLite[];
  plantRiskHistory: { h: number; score: number }[];
};

function EventStream() {
  const data = useJson<{ events: Ev[]; nowLabel: string }>("/api/events", 3000);
  return (
    <div className="card">
      <h2>Live plant event stream <span className="badge cool">auto-ingesting</span></h2>
      <div style={{ maxHeight: 120, overflowY: "auto" }}>
        {(data?.events ?? []).slice(0, 8).map((e) => (
          <div key={e.id} style={{ display: "flex", gap: 8, padding: "4px 0", fontSize: 12.5, borderBottom: "1px solid #223052" }}>
            <span className="mono muted" style={{ minWidth: 96 }}>{evHour(e.h)}</span>
            <span style={{ color: SEV[e.severity], minWidth: 10 }}>●</span>
            <span>{e.text}</span>
          </div>
        ))}
        {!data && <p className="muted">streaming…</p>}
      </div>
    </div>
  );
}

function heatColor(score: number) {
  if (score >= 80) return "#ff5c5c";
  if (score >= 60) return "#e06c5f";
  if (score >= 35) return "#d9a542";
  return "#10b981";
}

export default function ManagerHome() {
  const data = useJson<Plant>("/api/plant", 3000);
  if (!data) return <p className="muted">Loading plant…</p>;
  const top5 = [...data.risks].sort((a, b) => b.impactUSD - a.impactUSD).slice(0, 5);
  const hours = data.heatmap[0]?.cells.map((c) => c.h) ?? [];

  return (
    <>
      <h1>Plant Risk Overview</h1>
      <p className="sub">Simulated plant time: <b>{data.nowLabel}</b> · ranked by business impact, not chronology</p>

      <div className="grid g4" style={{ marginBottom: 14 }}>
        <KPI label="Target attainment (24h)" value={`${data.targetAttainment}%`} sub="units produced vs. committed" />
        <KPI label="Avg line risk" value={data.avgLineRisk} sub="0–100 across 4 lines" />
        <KPI label="Open alerts" value={data.openAlerts} sub="active, unresolved" />
        <KPI label="Escalations" value={data.escalations} sub="raised to you" />
      </div>

      <div className="grid" style={{ gridTemplateColumns: "1.4fr 1fr" }}>
        <div className="card">
          <h2>Line risk heatmap — last 12 hours</h2>
          <table className="tbl">
            <thead><tr><th>Line</th>{hours.map((h) => <th key={h} className="mono">{h % 24}:00</th>)}</tr></thead>
            <tbody>
              {data.heatmap.map((row) => (
                <tr key={row.lineId}>
                  <td><Link href={`/manager/line/${row.lineId}`}><LevelDot level={row.cells.at(-1)!.score >= 60 ? "high" : row.cells.at(-1)!.score >= 35 ? "medium" : "low"} />Line {row.lineId}</Link></td>
                  {row.cells.map((c) => (
                    <td key={c.h}><div className="heatcell" style={{ background: heatColor(c.score), opacity: 0.25 + 0.75 * (c.score / 100) }}>{c.score}</div></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>Click a line to drill into machines, drivers and forecast.</p>
        </div>

        <div className="card">
          <h2>Top risks by business impact</h2>
          <table className="tbl">
            <tbody>
              {top5.map((r) => (
                <tr key={r.id}>
                  <td><Link href={`/manager/line/${r.id.replace("line-", "")}`}>{r.subjectName}</Link></td>
                  <td><ScoreChip score={r.score} level={r.level} /></td>
                  <td style={{ textAlign: "right" }}><b>{usd(r.impactUSD)}</b><div className="muted" style={{ fontSize: 11 }}>exposure / shift</div></td>
                  <td><Sparkline data={r.history.map((x) => x.score)} color="#d9a542" /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <Link href="/manager/impact" className="btn" style={{ display: "inline-block", marginTop: 10 }}>Full impact board →</Link>
        </div>
      </div>

      <div className="grid g2" style={{ marginTop: 14 }}>
        <div className="card">
          <h2>Plant average risk — 24h trend</h2>
          <Sparkline data={data.plantRiskHistory.map((x) => x.score)} w={520} h={70} color="#7170ff" />
        </div>
        <EventStream />
      </div>
    </>
  );
}
