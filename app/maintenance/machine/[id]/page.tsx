"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useJson, post } from "@/components/useJson";
import { ScoreChip, ContributionBars, Sparkline, StatusBadge } from "@/components/ui";
import { Risk } from "@/lib/types";

type Data = {
  nowLabel: string;
  machine: { id: string; name: string; lineId: string; lineName: string };
  risk: Risk;
  stressSeries: number[];
  notes: { h: number; when: string; author: string; text: string }[];
  workorders: { id: string; status: string; priority: string; source: string }[];
};

export default function MachineDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const data = useJson<Data>(`/api/machines/${id}`, 3000);
  if (!data) return <p className="muted">Loading machine…</p>;
  const { machine, risk } = data;

  return (
    <>
      <p><Link href="/maintenance">← Machine health</Link></p>
      <h1>{machine.name} <span className="muted" style={{ fontWeight: 400 }}>({machine.id})</span></h1>
      <p className="sub">
        {machine.lineName} unit · {data.nowLabel} · risk <ScoreChip score={risk.score} level={risk.level} />
        {risk.disruption && <span className="badge hot" style={{ marginLeft: 8 }}>{risk.disruption.label}</span>}
      </p>

      <div className="grid g2">
        <div className="card">
          <h2>Why this score</h2>
          <ContributionBars contributions={risk.contributions} />
          <p style={{ fontSize: 13, marginTop: 10 }}>{risk.explanation}</p>
          {risk.anomaly && (
            <div className="badge hot" style={{ display: "inline-block", marginTop: 10, padding: "5px 12px" }}>
              ⚠ Anomaly detected — {risk.anomaly.metric} {risk.anomaly.sigma.toFixed(2)}σ above baseline
            </div>
          )}
          <h2 style={{ marginTop: 14 }}>Downtime &amp; forecast</h2>
          <p className="muted" style={{ fontSize: 12.5 }}>
            {risk.drivers.downtimeEvents24} events in last 24h · {risk.drivers.hoursDown24}h down · projected line shortfall ≈ {risk.forecast.shortfallUnits.toLocaleString()} units / 24h
          </p>
          <Sparkline data={risk.forecast.series} w={480} h={60} color="#e06c5f" />
        </div>

        <div className="card">
          <h2>Equipment stress — last 24h</h2>
          <Sparkline data={data.stressSeries} w={480} h={80} color="#7a7fad" />
          <h2 style={{ marginTop: 14 }}>Issue notes</h2>
          {data.notes.length === 0 && <p className="muted" style={{ fontSize: 13 }}>No notes yet.</p>}
          {data.notes.map((n, i) => (
            <div key={i} style={{ fontSize: 13, padding: "5px 0", borderBottom: "1px solid #223052" }}>
              <span className="mono muted">{n.when}</span> · {n.author}: {n.text}
            </div>
          ))}
          <h2 style={{ marginTop: 14 }}>Work orders</h2>
          {data.workorders.length === 0 && <p className="muted" style={{ fontSize: 13 }}>None yet.</p>}
          {data.workorders.map((w) => (
            <div key={w.id} className="rowflex" style={{ fontSize: 13, padding: "4px 0" }}>
              <span className="mono">{w.id}</span> <StatusBadge status={w.status} /> <span className="muted">{w.priority} · from {w.source}</span>
            </div>
          ))}
          <button className="btn primary" style={{ marginTop: 10 }} onClick={async () => { await post(`/api/machines/${machine.id}`, {}); router.refresh(); }}>
            + Create work order
          </button>
        </div>
      </div>
    </>
  );
}
