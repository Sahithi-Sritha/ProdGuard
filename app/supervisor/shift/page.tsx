"use client";
import { useJson } from "@/components/useJson";
import { Sparkline } from "@/components/ui";

type Plant = {
  shifts: { lineId: string; lineName: string; slots: { h: number; hourLabel: string; required: number; assigned: number }[] }[];
  material: { lineId: string; lineName: string; runwayHours: number; etaHours: number; stock: number; consumption: number }[];
  lines: { id: string; name: string; throughput: number; priority: number }[];
  orders: { lineId: string; product: string; qty: number; dueDay: number; priority: number }[];
};

export default function ShiftBoard() {
  const data = useJson<Plant>("/api/plant", 3000);
  if (!data) return <p className="muted">Loading shift…</p>;

  return (
    <>
      <h1>Shift Board — next 8 hours</h1>
      <p className="sub">Crew coverage, material runway and the order book your shift is committed to</p>

      <div className="grid g2">
        <div className="card">
          <h2>Crew coverage</h2>
          <table className="tbl">
            <thead><tr><th>Line</th>{data.shifts[0]?.slots.map((s) => <th key={s.h} className="mono">{s.h % 24}:00</th>)}</tr></thead>
            <tbody>
              {data.shifts.map((row) => (
                <tr key={row.lineId}>
                  <td><b>Line {row.lineId}</b></td>
                  {row.slots.map((s) => {
                    const gap = s.required - s.assigned;
                    return (
                      <td key={s.h} style={{ color: gap > 0 ? "var(--bad)" : "var(--ok)", fontWeight: gap > 0 ? 700 : 400 }}>
                        {s.assigned}/{s.required}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <h2>Material runway vs. next delivery</h2>
          <table className="tbl">
            <thead><tr><th>Line</th><th>Runway</th><th>Delivery in</th><th>Status</th><th>Trend</th></tr></thead>
            <tbody>
              {data.material.map((m) => {
                const risky = m.runwayHours < m.etaHours;
                return (
                  <tr key={m.lineId}>
                    <td><b>Line {m.lineId}</b> <span className="muted">{m.lineName}</span></td>
                    <td className="mono">{m.runwayHours}h</td>
                    <td className="mono">{m.etaHours}h</td>
                    <td>{risky ? <span className="badge hot">STOCK-OUT BEFORE DELIVERY</span> : <span className="badge cool">OK</span>}</td>
                    <td><Sparkline data={[m.runwayHours + 8, m.runwayHours + 4, m.runwayHours + 1, m.runwayHours]} w={80} h={24} color={risky ? "#e06c5f" : "#10b981"} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="muted" style={{ fontSize: 12, marginTop: 6 }}>Stock {Math.round(data.material[1]?.stock ?? 0).toLocaleString()} units on Line B at {data.material[1]?.consumption}/h after rush-order increase.</p>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <h2>Order book</h2>
        <table className="tbl">
          <thead><tr><th>Line</th><th>Product</th><th>Qty</th><th>Due</th><th>Priority</th></tr></thead>
          <tbody>
            {data.orders.map((o) => (
              <tr key={o.lineId + o.product}>
                <td>Line {o.lineId}</td><td>{o.product}</td><td>{o.qty.toLocaleString()}</td><td>Day {o.dueDay}</td>
                <td>{o.priority === 3 ? <span className="badge hot">RUSH</span> : o.priority === 2 ? <span className="badge">HIGH</span> : <span className="badge">STANDARD</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
