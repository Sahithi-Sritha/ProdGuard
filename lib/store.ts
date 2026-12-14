import { getDataset, START_NOW, HOURS, ADVANCE_STEP, LINES, MACHINES, lineDownFrac, defectRate, runwayAt, fmtHour, machineName } from "./simulate";
import { computeRisks, scoreAt, level } from "./engine";
import { Risk, Alert, AlertStatus, WorkOrder, LiveEvent } from "./types";

type StoreState = { now: number; alerts: Alert[]; workorders: WorkOrder[]; events: LiveEvent[]; seq: number };

function createStore(): StoreState {
  return { now: START_NOW, alerts: [], workorders: [], events: [], seq: 1 };
}
const g = globalThis as unknown as { __ewStore?: StoreState; __ewTimer?: ReturnType<typeof setInterval> };
if (!g.__ewStore) g.__ewStore = createStore();
export const store = g.__ewStore;

function pushEvent(kind: LiveEvent["kind"], severity: LiveEvent["severity"], text: string) {
  store.events.push({ id: `EV-${store.seq++}`, h: store.now, kind, severity, text });
  if (store.events.length > 200) store.events.splice(0, store.events.length - 200);
}

// Auto-streaming plant clock: the simulated plant advances on its own so dashboards,
// alerts and graphs move in real time during the demo.
const AUTO_TICK_MS = 6000;
if (!g.__ewTimer) {
  g.__ewTimer = setInterval(() => {
    try { advance(1); } catch { /* keep the heartbeat alive */ }
  }, AUTO_TICK_MS);
  (g.__ewTimer as unknown as { unref?: () => void }).unref?.();
}

export function risksNow(): Risk[] {
  return computeRisks(getDataset(), store.now);
}
export function riskById(id: string): Risk | undefined {
  return risksNow().find((r) => r.id === id);
}

function alertTriggered(r: Risk): boolean {
  return (
    r.score >= 55 ||
    (r.kind === "line" && r.drivers.runwayHours < r.drivers.deliveryEtaHours - 2) ||
    (r.kind === "line" && r.drivers.crewGap >= 2)
  );
}

export function ensureAlerts(rs: Risk[]) {
  for (const r of rs) {
    if (!alertTriggered(r)) continue;
    const existing = store.alerts.find((a) => a.riskId === r.id && a.status !== "RESOLVED");
    if (existing) {
      existing.score = r.score; existing.impactUSD = r.impactUSD; existing.level = r.level;
      existing.explanation = r.explanation;
      continue;
    }
    const id = `AL-${store.seq++}`;
    store.alerts.push({
      id, riskId: r.id, subjectName: r.subjectName, lineId: r.lineId,
      status: "NEW", createdAt: store.now, updatedAt: store.now,
      history: [{ h: store.now, action: `alert auto-created (risk ${r.score}, impact $${r.impactUSD.toLocaleString()})`, by: "System" }],
      checklist: r.actions.map((text) => ({ text, done: false })),
      score: r.score, impactUSD: r.impactUSD, level: r.level, explanation: r.explanation,
    });
    pushEvent("alert", r.level === "critical" || r.level === "high" ? "critical" : "warning",
      `Alert ${id} raised for ${r.subjectName} — risk ${r.score}/100, impact $${r.impactUSD.toLocaleString()}/shift`);
  }
}

function generateEvents(prev: number, now: number) {
  if (now <= prev) return;
  const ds = getDataset();

  // Machine downtime events entering the window
  for (const e of ds.downtime) {
    if (e.start >= prev && e.start < now) {
      pushEvent("downtime", e.end - e.start >= 2 ? "critical" : "warning",
        `${machineName(e.machineId)} (${e.machineId}) went DOWN — ${e.reason.toLowerCase()}, est. ${(e.end - e.start).toFixed(1)}h`);
    }
  }

  // Quality deviation crossing threshold
  for (const l of LINES) {
    const cur = defectRate(ds, l.id, Math.max(0, now - 1));
    const before = defectRate(ds, l.id, Math.max(0, prev - 1));
    if (cur > 0.05 && before <= 0.05) {
      pushEvent("quality", "warning", `Quality deviation on Line ${l.id} — defect rate now ${(cur * 100).toFixed(1)}% (baseline 2%)`);
    }
  }

  // Material runway falling below delivery ETA
  for (const l of LINES) {
    const rNow = runwayAt(ds, l.id, Math.max(0, now - 1));
    const rPrev = runwayAt(ds, l.id, Math.max(0, prev - 1));
    const eta = ds.deliveryEta[l.id] - now;
    if (rNow < eta && rPrev >= ds.deliveryEta[l.id] - prev) {
      pushEvent("material", "critical", `Line ${l.id} material runway ${rNow.toFixed(1)}h is now BELOW delivery ETA (${eta}h) — stock-out projected`);
    }
  }

  // Workforce gap opening
  for (const l of LINES) {
    for (let h = prev; h < now; h++) {
      const s = ds.shifts.find((x) => x.lineId === l.id && x.h === h);
      if (s && s.required - s.assigned >= 2) {
        pushEvent("workforce", "warning", `Line ${l.id} next shift is ${s.required - s.assigned} operators short (${fmtHour(h)})`);
        break;
      }
    }
  }
}

export function advance(step: number = ADVANCE_STEP): number {
  const prev = store.now;
  store.now = Math.min(HOURS - 1, store.now + step);
  generateEvents(prev, store.now);
  ensureAlerts(risksNow());
  return store.now;
}

export function transition(id: string, body: { action: string; index?: number; by?: string }): Alert | null {
  const a = store.alerts.find((x) => x.id === id);
  if (!a) return null;
  const by = body.by || "Supervisor";
  switch (body.action) {
    case "acknowledge": a.status = "ACKNOWLEDGED"; a.owner = by; break;
    case "escalate": a.status = "ESCALATED"; a.owner = "Plant Manager"; break;
    case "resolve": a.status = "RESOLVED"; break;
    case "reopen": a.status = "NEW"; break;
    case "toggle":
      if (body.index != null && a.checklist[body.index]) a.checklist[body.index].done = !a.checklist[body.index].done;
      break;
    default: return null;
  }
  if (body.action !== "toggle") {
    a.history.push({ h: store.now, action: body.action, by });
    pushEvent("workflow", "info", `Alert ${a.id} (${a.subjectName}) → ${a.status} by ${by}`);
  }
  a.updatedAt = store.now;
  return a;
}

export function addWorkOrder(machineId: string, source: string): WorkOrder | null {
  const m = MACHINES.find((x) => x.id === machineId);
  if (!m) return null;
  const r = riskById(`machine-${machineId}`);
  const wo: WorkOrder = {
    id: `WO-${store.seq++}`, machineId, machineName: m.name, lineId: m.lineId,
    priority: (r?.score ?? 0) >= 60 ? "HIGH" : "MEDIUM",
    status: "OPEN", createdAt: store.now, source,
  };
  store.workorders.unshift(wo);
  pushEvent("workorder", "info", `Work order ${wo.id} created for ${m.name} (${wo.priority}) from ${source}`);
  return wo;
}

export function toggleWorkOrder(id: string): WorkOrder | null {
  const wo = store.workorders.find((x) => x.id === id);
  if (!wo) return null;
  wo.status = wo.status === "OPEN" ? "DONE" : "OPEN";
  pushEvent("workorder", "info", `Work order ${wo.id} → ${wo.status}`);
  return wo;
}

export function eventFeed() {
  return {
    now: store.now,
    nowLabel: fmtHour(store.now),
    events: [...store.events].reverse().slice(0, 40),
  };
}

export function plantSummary() {
  const ds = getDataset();
  const now = store.now;
  let units = 0, target = 0;
  for (const l of LINES) {
    for (let h = Math.max(0, now - 24); h < now; h++) {
      target += l.throughput;
      const down = lineDownFrac(ds, l.id, h);
      const q = ds.quality[l.id][h];
      units += l.throughput * (1 - down) * (1 - (q.sampled ? q.defects / q.sampled : 0));
    }
  }
  const plantRisk = risksNow().filter((r) => r.kind === "line");
  const avgScore = Math.round(plantRisk.reduce((s, r) => s + r.score, 0) / plantRisk.length);
  return {
    now, nowLabel: fmtHour(now),
    targetAttainment: Math.round((units / Math.max(1, target)) * 1000) / 10,
    avgLineRisk: avgScore,
    openAlerts: store.alerts.filter((a) => a.status !== "RESOLVED").length,
    escalations: store.alerts.filter((a) => a.status === "ESCALATED").length,
  };
}

export { level, START_NOW, ADVANCE_STEP, fmtHour };
