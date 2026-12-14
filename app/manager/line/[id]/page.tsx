"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useJson } from "@/components/useJson";
import { ScoreChip, ContributionBars, Sparkline, usd } from "@/components/ui";
import { Risk } from "@/lib/types";

export default function LineDrilldown() {
  const { id } = useParams<{ id: string }>();
  const data = useJson<{ risks: Risk[] }>(`/api/risks?lineId=${id}`, 3000);
  if (!data) return <p className="muted">Loading line…</p>;
  const line = data.risks.find((r) => r.kind === "line");
  const machines = data.risks.filter((r) => r.kind === "machine").sort((a, b) => b.score - a.score);
  if (!line) return <p className="muted">Line not found.</p>;

  return (
    <>
      <p><Link href="/manager">← Plant overview</Link></p>
      <h1>{line.subjectName}</h1>
      <p className="sub">Risk <ScoreChip score={line.score} level={line.level} /> · exposure <b>{usd(line.impactUSD)}</b>/shift · forecast shortfall ≈ <b>{line.forecast.shortfallUnits.toLocaleString()} units</b> over next 24h</p>

      <div className="grid g2">
        <div className="card">
          <h2>Why this score — line</h2>
          <ContributionBars contributions={line.contributions} />
          <p style={{ fontSize: 13, marginTop: 10, color: "var(--ink)" }}>{line.explanation}</p>
        </div>
        <div className="card">
          <h2>Forecast — projected downtime fraction, next 24h</h2>
          <Sparkline data={line.forecast.series} w={520} h={90} color="#e06c5f" />
          <p className="muted" style={{ fontSize: 12, marginTop: 6 }}>EWMA + linear trend of the last 12h of downtime. No black box — the slope is the story.</p>
          <h2 style={{ marginTop: 14 }}>Risk history — 24h</h2>
          <Sparkline data={line.history.map((x) => x.score)} w={520} h={60} color="#d9a542" />
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <h2>Machines on this line</h2>
        <div className="grid g2">
          {machines.map((m) => (
            <div key={m.id} className="kpi" style={{ padding: 14 }}>
              <div className="spread">
                <b>{m.subjectName}</b>
                <ScoreChip score={m.score} level={m.level} />
              </div>
              <div className="rowflex" style={{ marginTop: 6, fontSize: 12, color: "var(--muted)" }}>
                <span>{m.drivers.downtimeEvents24} downtime events / 24h</span>
                <span>{m.drivers.hoursDown24}h down</span>
                <span>stress trend ↓</span>
              </div>
              <div style={{ marginTop: 8 }}><ContributionBars contributions={m.contributions} /></div>
              <p style={{ fontSize: 12.5, marginTop: 8 }}>{m.explanation}</p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
