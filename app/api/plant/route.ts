export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { plantSummary, risksNow, store } from "@/lib/store";
import { heatmap, scoreAt } from "@/lib/engine";
import { getDataset, LINES, MACHINES, runwayAt, fmtHour } from "@/lib/simulate";

export async function GET() {
  const ds = getDataset();
  const now = store.now;
  const material = LINES.map((l) => {
    const runway = Math.round(runwayAt(ds, l.id, Math.max(0, now - 1)) * 10) / 10;
    return {
      lineId: l.id, lineName: l.name, runwayHours: runway,
      etaHours: ds.deliveryEta[l.id] - now,
      stock: Math.round(ds.material[l.id][Math.max(0, now - 1)].stock),
      consumption: ds.material[l.id][Math.max(0, now - 1)].consumption,
    };
  });
  const shifts = LINES.map((l) => ({
    lineId: l.id, lineName: l.name,
    slots: Array.from({ length: 8 }, (_, i) => {
      const h = Math.min(71, now + i);
      const s = ds.shifts.find((x) => x.lineId === l.id && x.h === h)!;
      return { h, hourLabel: fmtHour(h), required: s.required, assigned: s.assigned };
    }),
  }));
  return NextResponse.json({
    ...plantSummary(),
    lines: LINES,
    machines: MACHINES,
    heatmap: heatmap(ds, now),
    risks: risksNow().filter((r) => r.kind === "line").map((r) => ({ id: r.id, subjectName: r.subjectName, score: r.score, level: r.level, impactUSD: r.impactUSD, history: r.history })),
    plantRiskHistory: (() => {
      const out: { h: number; score: number }[] = [];
      for (let h = Math.max(0, now - 24); h <= now; h++) {
        const scores = LINES.map((l) => scoreAt(ds, h, `line-${l.id}`).score);
        out.push({ h, score: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) });
      }
      return out;
    })(),
    material, shifts,
  });
}
