"use client";
import Link from "next/link";
import { useJson } from "@/components/useJson";
import { ScoreChip, Sparkline } from "@/components/ui";

type Machine = {
  id: string; name: string; lineId: string; lineName: string; score: number; level: string;
  impactUSD: number; history: { h: number; score: number }[];
  drivers: { downtimeEvents24: number; hoursDown24: number; defectPct: number };
  stressNow: number; stressSeries: number[];
  notes: { h: number; when: string; author: string; text: string }[];
  workorders: { id: string; status: string; priority: string }[];
};

export default function MachineHealth() {
  const data = useJson<{ machines: Machine[] }>("/api/machines", 3000);
  if (!data) return <p className="muted">Loading machines…</p>;

  return (
    <>
      <h1>Machine Health</h1>
      <p className="sub">All machines ranked by risk — open the worst one first. Issue notes appear as their simulated hour passes.</p>
      <div className="card">
        <table className="tbl">
          <thead><tr><th>Machine</th><th>Line</th><th>Risk</th><th>Events 24h</th><th>Down 24h</th><th>Stress</th><th>Risk 24h</th><th>WOs</th><th></th></tr></thead>
          <tbody>
            {data.machines.map((m) => (
              <tr key={m.id}>
                <td><b>{m.name}</b> <span className="muted mono">{m.id}</span></td>
                <td>{m.lineName}</td>
                <td><ScoreChip score={m.score} level={m.level} /></td>
                <td>{m.drivers.downtimeEvents24}</td>
                <td>{m.drivers.hoursDown24}h</td>
                <td className="mono" style={{ color: m.stressNow > 1.6 ? "var(--bad)" : "var(--ink)" }}>{m.stressNow.toFixed(2)}×</td>
                <td><Sparkline data={m.history.map((x) => x.score)} color="#d9a542" /></td>
                <td>{m.workorders.length}</td>
                <td><Link className="btn" href={`/maintenance/machine/${m.id}`}>Open →</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data.machines.some((m) => m.notes.length > 0) && (
        <div className="card" style={{ marginTop: 14 }}>
          <h2>Recent issue notes</h2>
          {data.machines.flatMap((m) => m.notes.map((n) => ({ ...n, machine: m.name, mid: m.id })))
            .sort((a, b) => b.h - a.h).slice(0, 6).map((n, i) => (
            <div key={i} style={{ padding: "6px 0", borderBottom: "1px solid #223052", fontSize: 13 }}>
              <span className="mono muted">{n.when}</span> · <b>{n.machine}</b> ({n.author}): {n.text}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
