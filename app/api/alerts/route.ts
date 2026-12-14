export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { store, risksNow } from "@/lib/store";

export async function GET() {
  const risks = Object.fromEntries(risksNow().map((r) => [r.id, { score: r.score, level: r.level, impactUSD: r.impactUSD }]));
  const alerts = [...store.alerts].sort((a, b) => (b.status === "RESOLVED" ? -1 : 0) - (a.status === "RESOLVED" ? -1 : 0) || b.score - a.score);
  return NextResponse.json({ now: store.now, alerts: alerts.map((a) => ({ ...a, risk: risks[a.riskId] ?? null })) });
}
