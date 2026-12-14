"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useJson, post } from "@/components/useJson";
import { ScoreChip, StatusBadge, ContributionBars, usd } from "@/components/ui";

type Alert = {
  id: string; riskId: string; subjectName: string; lineId: string; status: string; owner?: string;
  score: number; level: string; impactUSD: number; explanation: string;
  checklist: { text: string; done: boolean }[];
};

export default function SupervisorHome() {
  const router = useRouter();
  const data = useJson<{ alerts: Alert[] }>("/api/alerts", 3000);
  if (!data) return <p className="muted">Loading alerts…</p>;
  const active = data.alerts.filter((a) => a.status !== "RESOLVED");

  const act = async (id: string, action: string) => {
    await post(`/api/alerts/${id}`, { action, by: "Supervisor" });
    router.refresh();
  };

  if (active.length === 0)
    return (
      <>
        <h1>Live Alert Feed</h1>
        <p className="sub">Impact-ranked, not chronological</p>
        <div className="card muted">No active alerts. Advance the plant clock ⏩ to let the shift unfold — alerts fire automatically when risk crosses threshold.</div>
      </>
    );

  return (
    <>
      <h1>Live Alert Feed</h1>
      <p className="sub">Sorted by business impact. Every score is decomposed — no black box.</p>
      {active.map((a) => (
        <div key={a.id} className={`alertcard ${a.level}`}>
          <div className="spread">
            <div>
              <b>{a.subjectName}</b> <span className="muted">· {a.id} · impact {usd(a.impactUSD)}/shift</span>
              <div className="muted" style={{ fontSize: 12 }}>owner: {a.owner ?? "unassigned"}</div>
            </div>
            <span className="rowflex"><ScoreChip score={a.score} level={a.level} /> <StatusBadge status={a.status} /></span>
          </div>
          <p style={{ fontSize: 13, margin: "8px 0" }}>{a.explanation}</p>
          <div style={{ maxWidth: 560 }}>
            {a.checklist.map((c, i) => (
              <label key={i} className="check">
                <input type="checkbox" checked={c.done} onChange={() => post(`/api/alerts/${a.id}`, { action: "toggle", index: i }).then(() => router.refresh())} />
                <span style={{ textDecoration: c.done ? "line-through" : "none", color: c.done ? "var(--muted)" : "var(--ink)" }}>{c.text}</span>
              </label>
            ))}
          </div>
          <div className="rowflex" style={{ marginTop: 10 }}>
            <button className="btn ok" disabled={a.status !== "NEW"} onClick={() => act(a.id, "acknowledge")}>Acknowledge</button>
            <button className="btn danger" onClick={() => act(a.id, "escalate")}>Escalate to Plant Manager</button>
            <button className="btn" onClick={() => act(a.id, "resolve")}>Resolve</button>
            <Link className="btn" href={`/supervisor/alert/${a.id}`}>Detail →</Link>
          </div>
        </div>
      ))}
    </>
  );
}
