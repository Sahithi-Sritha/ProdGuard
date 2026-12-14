# Early Warning System — handoff (TCS hack project)

Built: complete working app in "TCS hack" project folder.

## Run
cd "TCS hack" && npm run dev  (or npm run build && npm start) — http://localhost:3000
Last verified: production build passes, all 12 pages 200 OK, full workflow tested on :3100.

## What it is
AI-Enabled Production Disruption Early Warning System (Manufacturing PS1), NO ML:
- Synthetic data generator (lib/simulate.ts), 72h horizon, 4 scripted disruption stories
  (Line B material drain + Palletizer 2 bearing failures, Line A quality creep, Line D crew gap).
- Explainable risk engine (lib/engine.ts): 6 weighted indicators -> 0-100 score with per-term
  contribution, business impact $ = risk x throughput x unit value x priority, EWMA+linear trend forecast.
- Alert lifecycle NEW -> ACKNOWLEDGED -> ESCALATED -> RESOLVED with audit trail; auto-fires at score>=55
  or material runway < delivery ETA or crew gap >= 2.
- 3 role dashboards: /manager (heatmap, impact board, escalations), /supervisor (alert feed,
  shift board, alert detail), /maintenance (machine health, machine detail, work orders).
- Demo control: "Advance plant clock" button in header (+2h per click).

## Judge demo script
1. Login as Plant Manager — calm plant, ~$ exposure ranking.
2. Advance clock x5-6 — Line B climbs to 62, fires alerts, jumps to #1 by impact ($15.9k).
3. Supervisor — why-breakdown + actions, Acknowledge -> Escalate.
4. Manager — escalation appears; forecast: ~4.6k units shortfall.
5. Maintenance — Palletizer 2 ranked #1, vibration ramp, create work order (auto HIGH priority).
Key line: "A traditional dashboard shows the shortfall at end of shift. We showed it at 9 AM with cause, cost, and options."
