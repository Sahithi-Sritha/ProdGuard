export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { store, risksNow } from "@/lib/store";
import { getDataset, MACHINES, fmtHour } from "@/lib/simulate";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  const ds = getDataset();
  const risks = risksNow().filter((r) => r.kind === "machine");
  const machines = MACHINES.map((m) => {
    const risk = risks.find((r) => r.subjectId === m.id)!;
    const notes = ds.notes.filter((n) => n.machineId === m.id && n.h <= store.now);
    const machine = {
      ...m,
      lineName: risk.lineName,
      score: risk.score,
      level: risk.level,
      impactUSD: risk.impactUSD,
      history: risk.history,
      drivers: risk.drivers,
      stressNow: ds.vibration[m.id][Math.max(0, store.now - 1)],
      stressSeries: ds.vibration[m.id].slice(Math.max(0, store.now - 24), store.now),
      notes: notes.map((n) => ({ ...n, when: fmtHour(n.h) })),
      workorders: store.workorders.filter((w) => w.machineId === m.id),
    };
    return machine;
  }).sort((a, b) => b.score - a.score);
  return NextResponse.json({ now: store.now, machines: id ? machines.filter((m) => m.id === id) : machines });
}
