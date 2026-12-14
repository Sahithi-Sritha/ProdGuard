export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { riskById } from "@/lib/store";

export async function GET(_req: Request, { params }: { params: { riskId: string } }) {
  const risk = riskById(params.riskId);
  if (!risk) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({
    riskId: risk.id,
    subjectName: risk.subjectName,
    score: risk.score,
    explanation: risk.explanation,
    actions: risk.actions,
    topFactors: [...risk.contributions].sort((a, b) => b.value * b.weight - a.value * a.weight).slice(0, 3),
  });
}
