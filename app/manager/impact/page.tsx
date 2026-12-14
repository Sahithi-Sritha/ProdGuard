"use client";
import { useJson } from "@/components/useJson";
import { ScoreChip, usd } from "@/components/ui";
import { Risk } from "@/lib/types";

export default function ImpactBoard() {
  const data = useJson<{ risks: Risk[] }>("/api/risks", 3000);
  if (!data) return <p className="muted">Loading…</p>;
  const rows = [...data.risks].sort((a, b) => b.impactUSD - a.impactUSD);

  const csv = () => {
    const header = "subject,type,score,level,impact_usd,runway_h,events_24h,defect_pct,crew_gap\n";
    const body = rows.map((r) =>
      [r.subjectName, r.kind, r.score, r.level, r.impactUSD, r.drivers.runwayHours, r.drivers.downtimeEvents24, r.drivers.defectPct, r.drivers.crewGap].join(",")
    ).join("\n");
    const blob = new Blob([header + body], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "business-impact.csv";
    a.click();
  };

  const total = rows.filter((r) => r.kind === "line").reduce((s, r) => s + r.impactUSD, 0);

  return (
    <>
      <h1>Business Impact Board</h1>
      <p className="sub">impact = risk × throughput × unit value × shift hours × order priority · total line exposure <b>{usd(total)}</b></p>
      <button className="btn" onClick={csv} style={{ marginBottom: 12 }}>⬇ Export CSV</button>
      <div className="card">
        <table className="tbl">
          <thead><tr><th>Subject</th><th>Type</th><th>Line</th><th>Risk</th><th>Impact / shift</th><th>Runway</th><th>Events 24h</th><th>Defect %</th><th>Crew gap</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><b>{r.subjectName}</b></td>
                <td className="muted">{r.kind}</td>
                <td>{r.lineName}</td>
                <td><ScoreChip score={r.score} level={r.level} /></td>
                <td><b>{usd(r.impactUSD)}</b></td>
                <td className={r.drivers.runwayHours < r.drivers.deliveryEtaHours ? "mono" : "mono muted"}
                    style={r.drivers.runwayHours < r.drivers.deliveryEtaHours ? { color: "var(--bad)" } : {}}>
                  {r.drivers.runwayHours}h
                </td>
                <td>{r.drivers.downtimeEvents24}</td>
                <td>{r.drivers.defectPct}%</td>
                <td>{r.drivers.crewGap}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
