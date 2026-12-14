"use client";
import { useRouter } from "next/navigation";
import { useJson, post } from "@/components/useJson";
import { StatusBadge } from "@/components/ui";

type WO = { id: string; machineId: string; machineName: string; lineId: string; priority: string; status: string; createdAt: number; source: string };

export default function WorkOrders() {
  const router = useRouter();
  const data = useJson<{ workorders: WO[] }>("/api/workorders", 3000);
  if (!data) return <p className="muted">Loading…</p>;
  const open = data.workorders.filter((w) => w.status === "OPEN");
  const done = data.workorders.filter((w) => w.status === "DONE");

  return (
    <>
      <h1>Work Orders</h1>
      <p className="sub">{open.length} open · {done.length} completed · priority inherits business impact</p>
      <div className="card">
        {data.workorders.length === 0 && <p className="muted">No work orders yet — create one from a machine page.</p>}
        <table className="tbl">
          <tbody>
            {data.workorders.map((w) => (
              <tr key={w.id}>
                <td className="mono"><b>{w.id}</b></td>
                <td><b>{w.machineName}</b> <span className="muted mono">{w.machineId}</span></td>
                <td>Line {w.lineId}</td>
                <td>{w.priority === "HIGH" ? <span className="badge hot">HIGH</span> : <span className="badge">MEDIUM</span>}</td>
                <td><StatusBadge status={w.status} /></td>
                <td className="muted" style={{ fontSize: 12 }}>h{w.createdAt} · {w.source}</td>
                <td>
                  <button className="btn" onClick={async () => { await post("/api/workorders", { action: "toggle", id: w.id }); router.refresh(); }}>
                    {w.status === "OPEN" ? "Mark done" : "Reopen"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
