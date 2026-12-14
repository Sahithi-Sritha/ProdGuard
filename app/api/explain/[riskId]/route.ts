export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { riskById } from "@/lib/store";
import { playbookFor } from "@/lib/engine";
import { explainWithGemini, geminiEnabled } from "@/lib/gemini";

export async function GET(_req: Request, { params }: { params: { riskId: string } }) {
  const risk = riskById(params.riskId);
  if (!risk) return NextResponse.json({ error: "not found" }, { status: 404 });

  // Grounded prompt: only computed facts go to the model
  const facts = [
    `Subject: ${risk.subjectName} (${risk.kind === "machine" ? "equipment item" : "process unit"}) in a petroleum refinery.`,
    `Process unit: ${risk.lineName}. Disruption class: ${risk.disruption?.label ?? "general"} (code ${risk.disruption?.type ?? "GENERAL"}).`,
    `Risk score: ${risk.score}/100. Factor contributions: ${risk.contributions.map((c) => `${c.label} ${Math.round(c.value * c.weight * 100)} pts`).join(", ")}.`,
    `Drivers: ${risk.drivers.downtimeEvents24} trips in last 24h, ${risk.drivers.hoursDown24}h down, off-spec rate ${risk.drivers.defectPct}%, hydrogen/material runway ${risk.drivers.runwayHours}h vs delivery in ${risk.drivers.deliveryEtaHours}h, crew gap ${risk.drivers.crewGap}, cargo priority ${risk.drivers.priority}/3.`,
    risk.anomaly ? `Anomaly: ${risk.anomaly.metric} ${risk.anomaly.sigma.toFixed(2)}σ above baseline.` : "",
    `Forecast: ~${risk.forecast.shortfallUnits.toLocaleString()} bbl throughput shortfall over next 24h if nothing changes.`,
    `Estimated business impact: $${risk.impactUSD.toLocaleString()} per shift.`,
    `Playbook for this disruption class: ${playbookFor(risk.disruption?.type ?? "") ?? "standard monitoring"}.`,
    "",
    `Write a 2-3 sentence natural-language explanation for the plant team: what is happening, why it matters operationally (refinery context: continuous process, cascading units, cargo commitments), and the single most urgent action. Use ONLY the facts above — do not invent numbers. No markdown, no headings.`,
  ].filter(Boolean).join("\n");

  const geminiText = await explainWithGemini(facts);

  return NextResponse.json({
    riskId: risk.id,
    subjectName: risk.subjectName,
    score: risk.score,
    disruption: risk.disruption,
    explanation: geminiText ?? risk.explanation,
    source: geminiText ? "gemini" : "template",
    geminiConfigured: geminiEnabled,
    actions: risk.actions,
    topFactors: [...risk.contributions].sort((a, b) => b.value * b.weight - a.value * a.weight).slice(0, 3),
  });
}
