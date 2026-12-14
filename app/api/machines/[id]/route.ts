export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { store, risksNow, addWorkOrder } from "@/lib/store";
import { getDataset, MACHINES, LINES, fmtHour } from "@/lib/simulate";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const ds = getDataset();
  const m = MACHINES.find((x) => x.id === params.id);
  if (!m) return NextResponse.json({ error: "not found" }, { status: 404 });
  const risk = risksNow().find((r) => r.subjectId === m.id)!;
  const line = LINES.find((l) => l.id === m.lineId)!;
  return NextResponse.json({
    now: store.now, nowLabel: fmtHour(store.now),
    machine: { ...m, lineName: line.name },
    risk,
    stressSeries: ds.vibration[m.id].slice(Math.max(0, store.now - 24), store.now),
    notes: ds.notes.filter((n) => n.machineId === m.id && n.h <= store.now).map((n) => ({ ...n, when: fmtHour(n.h) })),
    workorders: store.workorders.filter((w) => w.machineId === m.id),
  });
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const wo = addWorkOrder(params.id, "Maintenance dashboard");
  if (!wo) return NextResponse.json({ error: "bad request" }, { status: 400 });
  return NextResponse.json(wo);
}
