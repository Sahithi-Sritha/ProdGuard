"use client";
import { useJson } from "@/components/useJson";
import { StatusBadge, ScoreChip, usd } from "@/components/ui";

type Alert = {
  id: string; subjectName: string; lineId: string; status: string; owner?: string;
  score: number; level: string; impactUSD: number; explanation: string;
  history: { h: number; action: string; by: string }[];
};

export default function Escalations() {
  const data = useJson<{ alerts: Alert[] }>("/api/alerts", 3000);
  if (!data) return <p className="muted">Loading…</p>;
  const esc = data.alerts.filter((a) => a.status === "ESCALATED");

  return (
    <>
      <h1>Escalations</h1>
      <p className="sub">Alerts your supervisors escalated to you, with full context</p>
      {esc.length === 0 && <div className="card muted">No active escalations. Escalated alerts appear here the moment a supervisor raises one.</div>}
      {esc.map((a) => (
        <div key={a.id} className="alertcard high">
          <div className="spread">
            <b>{a.subjectName} <span className="muted">· {a.id}</span></b>
            <span className="rowflex"><ScoreChip score={a.score} level={a.level} /> <StatusBadge status={a.status} /></span>
          </div>
          <p style={{ fontSize: 13, margin: "8px 0" }}>{a.explanation}</p>
          <p className="muted" style={{ fontSize: 12 }}>Impact <b>{usd(a.impactUSD)}</b>/shift · owner: {a.owner ?? "—"}</p>
          <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
            {a.history.map((h, i) => <div key={i}>· h{h.h} {h.action} — {h.by}</div>)}
          </div>
        </div>
      ))}
    </>
  );
}
