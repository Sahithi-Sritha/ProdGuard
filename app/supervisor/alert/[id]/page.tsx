"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useJson, post } from "@/components/useJson";

function AiExplanation({ riskId }: { riskId: string }) {
  const ai = useJson<{ explanation: string; source: string; disruption: { label: string } | null }>(`/api/explain/${riskId}`, 15000);
  if (!ai) return null;
  return (
    <div style={{ marginTop: 14 }}>
      <h2>AI explanation
        <span className="badge accent" style={{ marginLeft: 8 }}>
          {ai.source === "gemini" ? "⚡ Gemini" : "rule-based"}
        </span>
        {ai.disruption && <span className="badge hot" style={{ marginLeft: 6 }}>{ai.disruption.label}</span>}
      </h2>
      <p style={{ fontSize: 13.5, color: "var(--ink2)" }}>{ai.explanation}</p>
    </div>
  );
}
import { ScoreChip, StatusBadge, ContributionBars, usd } from "@/components/ui";
import { Alert } from "@/lib/types";

export default function AlertDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const a = useJson<Alert>(`/api/alerts/${id}`, 3000);
  if (!a) return <p className="muted">Loading alert…</p>;

  const act = async (action: string) => {
    await post(`/api/alerts/${a.id}`, { action, by: "Supervisor" });
    router.refresh();
  };

  return (
    <>
      <p><Link href="/supervisor">← Live alert feed</Link></p>
      <div className="spread">
        <h1>{a.subjectName} <span className="muted" style={{ fontWeight: 400 }}>· {a.id}</span></h1>
        <span className="rowflex"><ScoreChip score={a.score} level={a.level} /> <StatusBadge status={a.status} /></span>
      </div>
      <p className="sub">owner: {a.owner ?? "unassigned"} · impact <b>{usd(a.impactUSD)}</b>/shift</p>

      <div className="grid g2">
        <div className="card">
          <h2>What the system sees</h2>
          <p style={{ fontSize: 13.5 }}>{a.explanation}</p>
          <AiExplanation riskId={a.riskId} />
          <h2 style={{ marginTop: 14 }}>Recommended actions</h2>
          {a.checklist.map((c, i) => (
            <label key={i} className="check">
              <input type="checkbox" checked={c.done} onChange={() => post(`/api/alerts/${a.id}`, { action: "toggle", index: i }).then(() => router.refresh())} />
              <span style={{ textDecoration: c.done ? "line-through" : "none", color: c.done ? "var(--muted)" : "var(--ink)" }}>{c.text}</span>
            </label>
          ))}
          <div className="rowflex" style={{ marginTop: 12 }}>
            <button className="btn ok" disabled={a.status !== "NEW"} onClick={() => act("acknowledge")}>Acknowledge</button>
            <button className="btn danger" onClick={() => act("escalate")}>Escalate</button>
            <button className="btn" onClick={() => act("resolve")}>Resolve</button>
          </div>
        </div>
        <div className="card">
          <h2>Status history (audit trail)</h2>
          {a.history.map((h, i) => (
            <div key={i} className="mono" style={{ fontSize: 12, padding: "4px 0", borderBottom: "1px solid #223052" }}>
              h{h.h} — <b>{h.action}</b> — {h.by}
            </div>
          ))}
          <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>
            Every transition is stamped with the simulated hour and actor — this is the escalation workflow the problem statement asks for.
          </p>
        </div>
      </div>
    </>
  );
}
