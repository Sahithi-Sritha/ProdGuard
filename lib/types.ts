export type Contribution = { key: string; label: string; value: number; weight: number };

export type RiskLevel = "low" | "medium" | "high" | "critical";

export type RiskDrivers = {
  downtimeEvents24: number;
  hoursDown24: number;
  defectPct: number; // percent
  runwayHours: number;
  deliveryEtaHours: number; // hours from now until next delivery
  crewGap: number;
  priority: number; // 1-3
};

export type LiveEvent = {
  id: string;
  h: number;
  kind: "downtime" | "quality" | "material" | "workforce" | "alert" | "workflow" | "workorder";
  severity: "info" | "warning" | "critical";
  text: string;
};

export type Risk = {
  id: string; // "line-B" | "machine-M-B2"
  kind: "line" | "machine";
  subjectId: string; // "B" | "M-B2"
  subjectName: string;
  lineId: string;
  lineName: string;
  score: number; // 0-100
  level: RiskLevel;
  contributions: Contribution[];
  impactUSD: number;
  forecast: { shortfallUnits: number; series: number[] };
  explanation: string;
  actions: string[];
  drivers: RiskDrivers;
  anomaly: { metric: string; sigma: number } | null;
  disruption: { type: string; label: string } | null;
  history: { h: number; score: number }[];
};

export type AlertStatus = "NEW" | "ACKNOWLEDGED" | "ESCALATED" | "RESOLVED";

export type Alert = {
  id: string;
  riskId: string;
  subjectName: string;
  lineId: string;
  status: AlertStatus;
  owner?: string;
  createdAt: number;
  updatedAt: number;
  history: { h: number; action: string; by: string }[];
  checklist: { text: string; done: boolean }[];
  score: number;
  impactUSD: number;
  level: RiskLevel;
  explanation: string;
};

export type WorkOrder = {
  id: string;
  machineId: string;
  machineName: string;
  lineId: string;
  priority: "HIGH" | "MEDIUM";
  status: "OPEN" | "DONE";
  createdAt: number;
  source: string;
};

export type ShiftSlot = { lineId: string; h: number; required: number; assigned: number };
