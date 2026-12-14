import { mulberry32, clamp01 } from "./rng";

export const HOURS = 72;
export const START_NOW = 48;
export const ADVANCE_STEP = 2;

export const LINES = [
  { id: "A", name: "Crude Distillation Unit", throughput: 120, valuePerUnit: 12, priority: 2 },
  { id: "B", name: "Diesel Hydrotreater", throughput: 200, valuePerUnit: 8, priority: 3 },
  { id: "C", name: "Naphtha Reformer", throughput: 80, valuePerUnit: 25, priority: 1 },
  { id: "D", name: "Distillate Blending", throughput: 150, valuePerUnit: 15, priority: 2 },
];

export const MACHINES = [
  { id: "P-101", lineId: "A", name: "Crude Feed Pump" },
  { id: "E-101", lineId: "A", name: "Crude Preheat Exchanger" },
  { id: "C-101", lineId: "A", name: "Atmospheric Column CDU" },
  { id: "F-201", lineId: "B", name: "Feed Filter Skid" },
  { id: "H-201", lineId: "B", name: "Reaction Furnace" },
  { id: "K-201", lineId: "B", name: "Hydrogen Compressor" },
  { id: "R-301", lineId: "C", name: "Reforming Reactor" },
  { id: "K-301", lineId: "C", name: "Recycle Compressor" },
  { id: "F-401", lineId: "D", name: "Product Filter Skid" },
];

// Dominant failure mode per equipment item — drives the refinery disruption taxonomy.
// fouling: filters & exchangers clog/foul gradually · degradation: rotating & reactor equipment
// process: column/process upsets
export const FAILURE_MODE: Record<string, string> = {
  "P-101": "degradation",
  "E-101": "fouling",
  "C-101": "process",
  "F-201": "fouling",
  "H-201": "fouling",
  "K-201": "degradation",
  "R-301": "degradation",
  "K-301": "degradation",
  "F-401": "fouling",
};

export const DISRUPTION_CLASSES: Record<string, { type: string; label: string; playbook: string }> = {
  FOULING: { type: "FOULING", label: "Fouling / clogging", playbook: "Backwash or replace filter elements; schedule exchanger decoke before dP limits trip the unit" },
  DEGRADATION: { type: "DEGRADATION", label: "Equipment degradation", playbook: "Condition-check bearings and seals; pre-stage spares and open a maintenance window before failure" },
  PROCESS: { type: "PROCESS", label: "Process upset", playbook: "Stabilize column conditions; check reflux and feed temperature before flooding escalates" },
  SUPPLY: { type: "SUPPLY", label: "Hydrogen / feed supply shortfall", playbook: "Expedite hydrogen trailer or feed cargo; re-sequence to lower-consumption operation" },
  SPEC: { type: "SPEC", label: "Off-spec product deviation", playbook: "Hold off-spec product in surge; increase lab sampling; adjust crude slate or blending ratio" },
  STAFFING: { type: "STAFFING", label: "Crew shortfall", playbook: "Call in standby operators; rebalance crew across units; authorize overtime to protect the cargo" },
};

const REASONS = [
  "Filter differential-pressure trip",
  "Furnace tube fouling",
  "Compressor vibration trip",
  "Pump seal leak",
  "Column flooding event",
  "Heat-exchanger fouling",
  "Instrument misread",
];

export type DowntimeEvent = { machineId: string; start: number; end: number; raw: string; reason: string };
export type IssueNote = { machineId: string; h: number; author: string; text: string };

export type Dataset = {
  downtime: DowntimeEvent[];
  quality: Record<string, { sampled: number; defects: number }[]>; // per line, per hour
  material: Record<string, { stock: number; consumption: number }[]>; // per line, per hour
  deliveryEta: Record<string, number>; // per line, absolute hour of next delivery
  shifts: ShiftSlotLike[]; // per line, per hour
  orders: { lineId: string; product: string; qty: number; dueDay: number; priority: number }[];
  notes: IssueNote[];
  vibration: Record<string, number[]>; // per machine, per hour
};
type ShiftSlotLike = { lineId: string; h: number; required: number; assigned: number };

function overlapFrac(ev: DowntimeEvent, h: number) {
  const s = Math.max(ev.start, h), e = Math.min(ev.end, h + 1);
  return Math.max(0, (e - s) / 1);
}

export function lineDownFrac(ds: Dataset, lineId: string, h: number) {
  const machIds = MACHINES.filter((m) => m.lineId === lineId).map((m) => m.id);
  let frac = 0;
  for (const ev of ds.downtime) {
    if (machIds.includes(ev.machineId) && h < HOURS) frac = Math.max(frac, overlapFrac(ev, h));
  }
  return clamp01(frac);
}

export function defectRate(ds: Dataset, lineId: string, h: number) {
  const q = ds.quality[lineId][h];
  return q.sampled ? q.defects / q.sampled : 0;
}

export function runwayAt(ds: Dataset, lineId: string, h: number) {
  const m = ds.material[lineId][h];
  return m.consumption > 0 ? m.stock / m.consumption : 99;
}

function buildDataset(): Dataset {
  const rnd = mulberry32(20260412);
  const downtime: DowntimeEvent[] = [];

  // Baseline: 1 sparse event per machine in the first 48h
  for (const m of MACHINES) {
    const start = Math.floor(rnd() * 40) + 4;
    const dur = 0.5 + rnd() * 1.5;
    const raw = REASONS[Math.floor(rnd() * REASONS.length)];
    downtime.push({ machineId: m.id, start, end: start + dur, raw, reason: raw });
  }

  // STORY C — equipment degradation: feed filter skid (Diesel Hydrotreater) repeatedly clogging
  const storyC: [number, number, string][] = [
    [53, 1.5, "Filter dP excursion"],
    [55, 2.0, "Filter dP excursion"],
    [57, 2.5, "Filter dP excursion"],
    [59, 3.0, "Filter dP excursion"],
    [63, 2.0, "Filter dP excursion"],
  ];
  for (const [s, d, r] of storyC) downtime.push({ machineId: "F-201", start: s, end: s + d, raw: r, reason: "Fouling / clogging" });

  // Quality per line per hour — STORY B: CDU off-spec creep (crude slate variation) from h=58
  const quality: Dataset["quality"] = {};
  for (const l of LINES) {
    quality[l.id] = [];
    for (let h = 0; h < HOURS; h++) {
      let rate = 0.02 + rnd() * 0.012;
      if (l.id === "A" && h >= 58) rate = Math.min(0.09, rate + 0.0016 * Math.pow(h - 58, 1.25));
      quality[l.id].push({ sampled: 100, defects: Math.round(rate * 100) });
    }
  }

  // Material per line per hour — STORY A: Line B stock drains fast from h=52, delivery lands h=70
  const material: Dataset["material"] = {};
  const deliveryEta: Record<string, number> = { A: 80, B: 70, C: 84, D: 76 };
  const spec: Record<string, { stock0: number; cons: number }> = {
    A: { stock0: 9130, cons: 110 },
    B: { stock0: 3300, cons: 40 },
    C: { stock0: 5460, cons: 60 },
    D: { stock0: 8925, cons: 105 },
  };
  for (const l of LINES) {
    const { stock0, cons } = spec[l.id];
    material[l.id] = [];
    let stock = stock0;
    for (let h = 0; h < HOURS; h++) {
      const c = l.id === "B" && h >= 52 ? 75 : cons;
      material[l.id].push({ stock, consumption: c });
      stock -= c;
      if (l.id === "B" && h === 69) stock += 2000; // delivery received
    }
  }

  // Shifts per line per hour — STORY D: Line D night crew short, h=60..67
  const shifts: Dataset["shifts"] = [];
  for (const l of LINES) {
    for (let h = 0; h < HOURS; h++) {
      let assigned = 8;
      if (l.id === "D" && h >= 60 && h <= 67) assigned = 6;
      shifts.push({ lineId: l.id, h, required: 8, assigned });
    }
  }

  const orders = [
    { lineId: "A", product: "Naphtha feed commitment", qty: 5600, dueDay: 3, priority: 2 },
    { lineId: "B", product: "BS-VI diesel cargo", qty: 9400, dueDay: 2, priority: 3 },
    { lineId: "C", product: "High-octane reformate", qty: 2200, dueDay: 5, priority: 1 },
    { lineId: "D", product: "Distillate blend plan", qty: 4800, dueDay: 3, priority: 2 },
  ];

  const notes: IssueNote[] = [
    { machineId: "K-301", h: 30, author: "Maintenance", text: "Minor seal weep observed during startup checks." },
    { machineId: "H-201", h: 41, author: "Supervisor", text: "Burner misaligned; corrected on shift." },
    { machineId: "F-201", h: 56, author: "Maintenance", text: "Differential pressure climbing on feed filter — backwash due." },
    { machineId: "F-201", h: 62, author: "Supervisor", text: "Filter skid tripping intermittently under full feed." },
    { machineId: "F-401", h: 61, author: "Supervisor", text: "Night shift short two operators; blending output affected." },
  ];

  // Equipment stress index per machine (vibration / dP trend composite) — ramps on F-201 from h=54
  const vibration: Dataset["vibration"] = {};
  for (const m of MACHINES) {
    vibration[m.id] = [];
    for (let h = 0; h < HOURS; h++) {
      let v = 1 + rnd() * 0.15;
      if (m.id === "F-201" && h >= 54) v = Math.min(2.4, v + 0.07 * (h - 54));
      vibration[m.id].push(Math.round(v * 100) / 100);
    }
  }

  return { downtime, quality, material, deliveryEta, shifts, orders, notes, vibration };
}

const g = globalThis as unknown as { __ewDataset?: Dataset };
export function getDataset(): Dataset {
  if (!g.__ewDataset) g.__ewDataset = buildDataset();
  return g.__ewDataset;
}

export function lineName(id: string) {
  return LINES.find((l) => l.id === id)?.name ?? id;
}
export function machineName(id: string) {
  return MACHINES.find((m) => m.id === id)?.name ?? id;
}
export function fmtHour(h: number) {
  const day = Math.floor(h / 24) + 1;
  const hh = ((h % 24) + 11) % 12 + 1;
  const ampm = h % 24 < 12 ? "AM" : "PM";
  return `Day ${day} ${hh}:00 ${ampm}`;
}
