import { Dataset, LINES, MACHINES, FAILURE_MODE, DISRUPTION_CLASSES, lineDownFrac, defectRate, runwayAt, fmtHour, HOURS } from "./simulate";
import { Risk, Contribution, RiskLevel, RiskDrivers } from "./types";
import { clamp01 } from "./rng";

const WEIGHTS: Record<string, number> = {
  downtime: 0.25, trend: 0.15, quality: 0.20, material: 0.20, workforce: 0.10, order: 0.10,
};
const LABELS: Record<string, string> = {
  downtime: "Downtime frequency", trend: "Downtime trend", quality: "Spec drift",
  material: "Hydrogen / material runway", workforce: "Crew coverage", order: "Order priority",
};

export function level(score: number): RiskLevel {
  if (score >= 80) return "critical";
  if (score >= 60) return "high";
  if (score >= 35) return "medium";
  return "low";
}

function lineFeatures(ds: Dataset, now: number, lineId: string) {
  const w0 = Math.max(0, now - 24), w1 = now;
  const events = ds.downtime.filter((e) => MACHINES.some((m) => m.lineId === lineId && m.id === e.machineId) && e.start < w1 && e.end > w0);
  const hoursDown24 = events.reduce((s, e) => s + Math.min(e.end, w1) - Math.max(e.start, w0), 0);
  const prev0 = Math.max(0, now - 48);
  const hoursDownPrev = ds.downtime
    .filter((e) => MACHINES.some((m) => m.lineId === lineId && m.id === e.machineId) && e.start < w0 && e.end > prev0)
    .reduce((s, e) => s + Math.min(e.end, w0) - Math.max(e.start, prev0), 0);

  const qNow = [1, 2, 3, 4].map((i) => defectRate(ds, lineId, now - i)).filter((_, i) => now - 1 - i >= 0);
  const qCur = qNow.length ? qNow.reduce((a, b) => a + b, 0) / qNow.length : 0;
  const qBase: number[] = [];
  for (let h = Math.max(0, now - 72); h < Math.max(0, now - 48); h++) qBase.push(defectRate(ds, lineId, h));
  const qBaseAvg = qBase.length ? qBase.reduce((a, b) => a + b, 0) / qBase.length : 0.02;

  const runway = runwayAt(ds, lineId, Math.max(0, now - 1));
  const eta = ds.deliveryEta[lineId] - now;

  let crewGap = 0;
  for (let h = now; h < Math.min(HOURS, now + 8); h++) {
    const s = ds.shifts.find((x) => x.lineId === lineId && x.h === h);
    if (s) crewGap = Math.max(crewGap, s.required - s.assigned);
  }

  const line = LINES.find((l) => l.id === lineId)!;
  const dn = clamp01((events.length / 0.5) / 6);
  const dt = clamp01((hoursDown24 - hoursDownPrev) / 6);
  const q = clamp01((qCur - qBaseAvg) / Math.max(qBaseAvg, 0.01) / 2);
  const mat = clamp01(1 - runway / 24);
  const wf = clamp01(crewGap / 3);
  const op = line.priority / 3;

  return { dn, dt, q, mat, wf, op, drivers: {
    downtimeEvents24: events.length, hoursDown24: Math.round(hoursDown24 * 10) / 10,
    defectPct: Math.round(qCur * 1000) / 10, runwayHours: Math.round(runway * 10) / 10,
    deliveryEtaHours: eta, crewGap, priority: line.priority,
  } as RiskDrivers };
}

export function scoreAt(ds: Dataset, now: number, riskId: string): { score: number; contributions: Contribution[]; drivers: RiskDrivers } {
  const isMachine = riskId.startsWith("machine-");
  const subjectId = isMachine ? riskId.slice(8) : riskId.slice(5);
  const machine = isMachine ? MACHINES.find((m) => m.id === subjectId)! : null;
  const lineId = isMachine ? machine!.lineId : subjectId;
  const f = lineFeatures(ds, now, lineId);

  let dn = f.dn, dt = f.dt;
  if (isMachine) {
    const w0 = Math.max(0, now - 24);
    const evs = ds.downtime.filter((e) => e.machineId === subjectId && e.start < now && e.end > w0);
    const hd = evs.reduce((s, e) => s + Math.min(e.end, now) - Math.max(e.start, w0), 0);
    const prev0 = Math.max(0, now - 48);
    const hprev = ds.downtime.filter((e) => e.machineId === subjectId && e.start < w0 && e.end > prev0)
      .reduce((s, e) => s + Math.min(e.end, w0) - Math.max(e.start, prev0), 0);
    dn = clamp01((evs.length / 0.5) / 6);
    dt = clamp01((hd - hprev) / 6);
  }

  const contributions: Contribution[] = [
    { key: "downtime", label: LABELS.downtime, value: dn, weight: WEIGHTS.downtime },
    { key: "trend", label: LABELS.trend, value: dt, weight: WEIGHTS.trend },
    { key: "quality", label: LABELS.quality, value: f.q, weight: WEIGHTS.quality },
    { key: "material", label: LABELS.material, value: f.mat, weight: WEIGHTS.material },
    { key: "workforce", label: LABELS.workforce, value: f.wf, weight: WEIGHTS.workforce },
    { key: "order", label: LABELS.order, value: f.op, weight: WEIGHTS.order },
  ];
  const score = Math.round(100 * contributions.reduce((s, c) => s + c.value * c.weight, 0));
  return { score, contributions, drivers: f.drivers };
}

function vibrationSigma(ds: Dataset, machineId: string, now: number) {
  const series = ds.vibration[machineId];
  const base = series.slice(0, 48);
  const mean = base.reduce((a, b) => a + b, 0) / base.length;
  const std = Math.max(0.05, Math.sqrt(base.reduce((s, v) => s + (v - mean) ** 2, 0) / base.length));
  return (series[Math.max(0, now - 1)] - mean) / std;
}

/** Refinery disruption taxonomy: classify a risk into an industry disruption class
 *  from its dominant factor + the equipment's real failure mode, with an action playbook. */
export function classifyDisruption(riskId: string, contributions: Contribution[]): { type: string; label: string } | null {
  const isMachine = riskId.startsWith("machine-");
  const subjectId = isMachine ? riskId.slice(8) : riskId.slice(5);
  const machine = isMachine ? MACHINES.find((m) => m.id === subjectId) : null;
  const top = [...contributions].sort((a, b) => b.value * b.weight - a.value * a.weight)[0];
  let cls: string;
  if (top.key === "material") cls = "SUPPLY";
  else if (top.key === "quality") cls = "SPEC";
  else if (top.key === "workforce") cls = "STAFFING";
  else if (top.key === "downtime" || top.key === "trend") {
    const mode = isMachine ? FAILURE_MODE[subjectId] : "fouling"; // lines inherit worst-case
    cls = mode === "fouling" ? "FOULING" : mode === "process" ? "PROCESS" : "DEGRADATION";
  } else cls = "DEGRADATION";
  const d = DISRUPTION_CLASSES[cls];
  return { type: d.type, label: d.label };
}

export function playbookFor(type: string): string | null {
  return DISRUPTION_CLASSES[type]?.playbook ?? null;
}

function forecastFor(ds: Dataset, now: number, lineId: string) {
  const series: number[] = [];
  for (let h = Math.max(0, now - 12); h < now; h++) series.push(lineDownFrac(ds, lineId, h));
  const n = series.length || 1;
  const xm = (n - 1) / 2, ym = series.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  series.forEach((y, i) => { num += (i - xm) * (y - ym); den += (i - xm) ** 2; });
  const slope = den ? num / den : 0;
  let shortfall = 0;
  const proj: number[] = [];
  for (let i = 0; i < 24; i++) {
    const f = clamp01(ym + slope * i);
    proj.push(Math.round(f * 100));
    shortfall += LINES.find((l) => l.id === lineId)!.throughput * f;
  }
  return { shortfallUnits: Math.round(shortfall), series: proj };
}

function actionsFor(contribs: Contribution[], drivers: RiskDrivers, subjectName: string): string[] {
  const acts: string[] = [];
  const top = [...contribs].filter((c) => c.value > 0.35).sort((a, b) => b.value * b.weight - a.value * a.weight);
  for (const c of top) {
    if (c.key === "material") {
      acts.push(`Expedite material PO for ${subjectName} — runway ${drivers.runwayHours}h vs delivery in ${drivers.deliveryEtaHours}h`);
      acts.push("Re-sequence today's orders to the lower-consumption SKU");
      acts.push("Notify planning of possible line stoppage window");
    }
    if (c.key === "downtime" || c.key === "trend") {
      acts.push(`Dispatch maintenance to ${subjectName} (priority from business impact)`);
      acts.push("Pre-stage spare-parts kit before next shift");
      acts.push("Add hourly monitoring checkpoint until stable for 4h");
    }
    if (c.key === "quality") {
      acts.push(`Hold current lot for QC review (defect rate ${drivers.defectPct}%)`);
      acts.push("Increase inspection sampling frequency to hourly");
      acts.push("Check tooling calibration at upstream station");
    }
    if (c.key === "workforce") {
      acts.push(`Call in standby operator — gap of ${drivers.crewGap} on next shift`);
      acts.push("Rebalance crew from adjacent line for 4 hours");
      acts.push("Authorize limited overtime to protect the committed order");
    }
  }
  return acts.slice(0, 4).length ? acts.slice(0, 4) : ["Monitor — no dominant risk factor; keep standard checks"];
}

function explain(contribs: Contribution[], drivers: RiskDrivers, subjectName: string, lineNameStr: string, score: number, shortfall: number, impact: number): string {
  const top = [...contribs].sort((a, b) => b.value * b.weight - a.value * a.weight).filter((c) => c.value > 0.15).slice(0, 2);
  const why = top.map((c) => `${c.label.toLowerCase()} (${Math.round(c.value * c.weight * 100)} pts)`).join(" and ");
  const detail =
    drivers.runwayHours < drivers.deliveryEtaHours
      ? ` Material runway is ${drivers.runwayHours}h against delivery in ${drivers.deliveryEtaHours}h — a stock-out is likely before replenishment.`
      : "";
  const dtPart = drivers.downtimeEvents24 ? ` ${drivers.downtimeEvents24} downtime event(s) in the last 24h (${drivers.hoursDown24}h down).` : "";
  const qPart = drivers.defectPct > 3 ? ` Defect rate is running at ${drivers.defectPct}%.` : "";
  const wfPart = drivers.crewGap >= 2 ? ` Next shift is ${drivers.crewGap} operators short.` : "";
  const fc = shortfall > 40 ? ` If nothing changes, expect ~${shortfall.toLocaleString()} units of shortfall over the next 24h.` : "";
  return `${subjectName} in the ${lineNameStr} unit scores ${score}/100, driven mainly by ${why}.${detail}${dtPart}${qPart}${wfPart}${fc} Estimated business impact: $${Math.round(impact).toLocaleString()}.`;
}

export function computeRisks(ds: Dataset, now: number): Risk[] {
  const risks: Risk[] = [];

  for (const l of LINES) {
    const id = `line-${l.id}`;
    const { score, contributions, drivers } = scoreAt(ds, now, id);
    const fc = forecastFor(ds, now, l.id);
    const hoursAtRisk = 8;
    const prioMult = 1 + (l.priority - 1) * 0.5;
    const impact = (score / 100) * l.throughput * l.valuePerUnit * hoursAtRisk * prioMult;
    const history: { h: number; score: number }[] = [];
    for (let h = Math.max(0, now - 24); h <= now; h++) history.push({ h, score: scoreAt(ds, h, id).score });
    risks.push({
      id, kind: "line", subjectId: l.id, subjectName: `Line ${l.id} — ${l.name}`, lineId: l.id, lineName: l.name,
      score, level: level(score), contributions, impactUSD: Math.round(impact), forecast: fc,
      explanation: explain(contributions, drivers, `Line ${l.id} (${l.name})`, l.name, score, fc.shortfallUnits, impact),
      actions: actionsFor(contributions, drivers, `Line ${l.id}`),
      drivers, anomaly: null, disruption: classifyDisruption(id, contributions), history,
    });
  }

  for (const m of MACHINES) {
    const id = `machine-${m.id}`;
    const { score, contributions, drivers } = scoreAt(ds, now, id);
    const l = LINES.find((x) => x.id === m.lineId)!;
    const share = 1 / MACHINES.filter((x) => x.lineId === m.lineId).length;
    const prioMult = 1 + (l.priority - 1) * 0.5;
    const impact = (score / 100) * l.throughput * share * l.valuePerUnit * 8 * prioMult;
    const fc = forecastFor(ds, now, m.lineId);
    const sigma = Math.round(vibrationSigma(ds, m.id, now) * 100) / 100;
    const anomaly = sigma >= 2 ? { metric: "equipment stress", sigma } : null;
    const history: { h: number; score: number }[] = [];
    for (let h = Math.max(0, now - 24); h <= now; h++) history.push({ h, score: scoreAt(ds, h, id).score });
    const explanation = explain(contributions, drivers, `${m.name} (${m.id})`, l.name, score, Math.round(fc.shortfallUnits * share), impact);
    risks.push({
      id, kind: "machine", subjectId: m.id, subjectName: `${m.name} (${m.id})`, lineId: m.lineId, lineName: l.name,
      score, level: level(score), contributions, impactUSD: Math.round(impact), forecast: fc,
      explanation: anomaly
        ? `${explanation} Anomaly detection: ${anomaly.metric} running ${anomaly.sigma.toFixed(2)}σ above baseline — early fouling/degradation signature.`
        : explanation,
      actions: actionsFor(contributions, drivers, `${m.name} (${m.id})`),
      drivers, anomaly, disruption: classifyDisruption(id, contributions), history,
    });
  }

  return risks;
}

export function heatmap(ds: Dataset, now: number) {
  const out: { lineId: string; cells: { h: number; score: number }[] }[] = [];
  for (const l of LINES) {
    const cells: { h: number; score: number }[] = [];
    for (let h = Math.max(0, now - 12); h <= now; h++) cells.push({ h, score: scoreAt(ds, h, `line-${l.id}`).score });
    out.push({ lineId: l.id, cells });
  }
  return out;
}
