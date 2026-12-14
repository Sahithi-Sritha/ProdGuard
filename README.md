# ⚡ ProdGuard — AI-Enabled Petroleum Refinery Early Warning System

**Mission.** ProdGuard is an AI-enabled production disruption early warning system for petroleum
refineries and petroleum manufacturing plants. The challenge it solves: help plant teams identify
**early signals of disruption** across multiple operational inputs — equipment, product quality,
hydrogen and material supply, workforce, cargo commitments — and **prioritize them by business
impact**. It combines **predictive insights, contextual reasoning, and decision support** to guide
plant teams **before issues become critical**. The outcome: faster intervention, better
prioritization, improved production continuity.

Manufacturing PS1 hackathon build. **Mock data streams in automatically**, disruptions fire,
alerts are raised, and three role dashboards update live (3s polling). No trained ML models —
the "ML Intelligence Engine" is a transparent statistical layer: z-score anomaly detection,
weighted multi-factor risk scoring, EWMA + linear-trend forecasting. Every number is explainable.

## Problem statement → implementation map

| Problem statement asks | ProdGuard implements |
|---|---|
| Early signals across multiple operational inputs (downtime, material, quality, workforce, demand) | Six rolling indicators from all five streams: trip frequency, trip trend, spec drift, hydrogen/material runway, crew gap, cargo priority |
| Disruptions detected after they impact output | Threshold alerts fire pre-impact (e.g. hydrogen runway breaching delivery ETA) + 24h shortfall forecast |
| Dashboards don't explain what's next or recommend a response | Event feed (what happened) + forecast (what's next) + per-class action playbook (what to do) |
| Prioritize risks based on business impact | impact $ = risk × throughput × product value × cargo priority; alerts ranked by dollars |
| Root-cause identification delays | Every score decomposes into named factor contributions, printed on each alert |
| Role-friendly insights for managers, supervisors, maintenance | Three role dashboards over one intelligence core |
| Risk prioritization, recommended actions, NL explanations, escalation workflow | Impact board · action checklists per disruption class · Gemini/template explanations · NEW→ACKNOWLEDGED→ESCALATED→RESOLVED with audit trail |
| Measurable operational value | $ exposure per shift, target-attainment KPI, projected shortfall per unit |

## Refinery disruption taxonomy

Every alert is classified into an industry disruption class from its dominant risk factor plus the
equipment's real failure mode (filters and exchangers foul; rotating and reactor equipment
degrades; columns upset). Each class carries an action playbook:

| Class | Trigger | Playbook |
|---|---|---|
| FOULING | trips on filter skids / exchangers / furnace | backwash or replace elements; schedule decoke before dP trips the unit |
| DEGRADATION | trips on pumps, compressors, reactor | condition-check bearings/seals; pre-stage spares, open maintenance window |
| PROCESS | column upset dominant | stabilize column conditions; check reflux and feed temperature |
| SUPPLY | hydrogen/material runway dominant | expedite trailer or cargo; re-sequence to lower-consumption operation |
| SPEC | off-spec rate dominant | hold product in surge; increase lab sampling; adjust crude slate |
| STAFFING | crew gap dominant | call in standby operators; rebalance crew; authorize overtime |

## Gemini explanation layer

The `/api/explain/[riskId]` endpoint calls **Gemini** (`gemini-2.0-flash` by default) with a
*grounded* prompt — only computed facts from the risk engine go in, so the model phrases the
situation but cannot invent numbers. Set:

```
GEMINI_API_KEY=...        # optional — without it the rule-based template explanation is used
GEMINI_MODEL=gemini-2.0-flash   # optional override
```

## Auth — Supabase

Dashboards sit behind Supabase email/password auth (`@supabase/supabase-js`). Set:

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

With both set: sign up / sign in on `/login`, then pick a role station. Without them the
login page shows **demo mode** (one click in, no accounts) so the demo never blocks.
The auth guard lives in `components/Shell.tsx` + `lib/supabase.ts`.

## Run

```bash
npm install
npm run dev        # http://localhost:3000
# or: npm run build && npm start
```

The plant clock auto-advances 1 simulated hour every **6 seconds** (server-side heartbeat in
`lib/store.ts`). The header shows a LIVE badge; new disruptions toast-notify whichever role
dashboard you're on. `⏩ +2h` fast-forwards manually.

## Architecture (as presented)

```
Synthetic Plant Data Generator      machine · production · maintenance · quality · materials · workforce
        ↓  (1 simulated hour / 6s, disruption stories injected)
Data Processing                     cleaning · feature engineering · time-series windows
        ↓
ML Intelligence Engine              anomaly detection (vibration z-score σ) · risk prediction (weighted
        ↓                            multi-factor model) · trend forecasting (EWMA + linear slope)
Decision Intelligence               impact scoring ($) · risk prioritization · recommended actions
        ↓
LLM Explanation Layer               natural-language explanations · action summaries
        ↓                            (template engine today; LLM API is a drop-in swap in lib/engine.ts)
ProdGuard Dashboard                Plant Manager · Production Supervisor · Maintenance Team
```

## Backend: Supabase swap-in

The in-memory store (`lib/store.ts`) is the single persistence seam — every read/write goes
through it, so pointing it at Supabase Postgres is one file. Target schema:

```sql
create table machines (id text primary key, line_id text, name text, type text);
create table downtime_events (id bigint generated always as identity primary key,
  machine_id text references machines(id), start_ts timestamptz, end_ts timestamptz,
  raw_reason text, reason text);
create table production_logs (id bigint generated always as identity primary key,
  line_id text, ts timestamptz, units int, target_units int, scrap_units int);
create table quality_inspections (id bigint generated always as identity primary key,
  line_id text, ts timestamptz, sampled int, defects int, lot_id text);
create table materials (id bigint generated always as identity primary key,
  line_id text, sku text, stock numeric, consumption_rate numeric, next_delivery_eta timestamptz);
create table shifts (id bigint generated always as identity primary key,
  line_id text, slot_start timestamptz, required int, assigned int);
create table orders (id bigint generated always as identity primary key,
  line_id text, product text, qty int, due_date date, priority int);
create table issue_notes (id bigint generated always as identity primary key,
  machine_id text references machines(id), ts timestamptz, author text, note text);
create table risks (id text primary key, kind text, subject_id text, score numeric,
  level text, impact_usd numeric, contributions jsonb, computed_at timestamptz);
create table alerts (id text primary key, risk_id text references risks(id), status text,
  owner text, created_at timestamptz, updated_at timestamptz, checklist jsonb);
create table alert_history (id bigint generated always as identity primary key,
  alert_id text references alerts(id), ts timestamptz, action text, actor text);
create table work_orders (id text primary key, machine_id text references machines(id),
  priority text, status text, created_at timestamptz, source text);
create table events (id text primary key, ts timestamptz, kind text, severity text, text_note text);
```

Wire-up: set `NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_KEY`, replace the store's
read/write helpers with Supabase queries (or enable Realtime channels and swap client polling
for subscriptions — the UI code doesn't change).

## Role dashboards

| Role | Route | Question it answers |
|---|---|---|
| 🏭 Plant Manager | `/manager` (+ impact, escalations, line drill-down) | What should I worry about first — by dollars? |
| 👷 Supervisor | `/supervisor` (+ shift board, alert detail) | What do I do right now? |
| 🔧 Maintenance | `/maintenance` (+ machine detail, work orders) | Which machine do I open first? |

## API

`/api/plant` · `/api/risks[?kind|lineId]` · `/api/risks/[id]` · `/api/alerts` ·
`/api/alerts/[id]` (GET + POST transitions/toggle) · `/api/machines` · `/api/machines/[id]`
(GET + POST work order) · `/api/workorders` · `/api/explain/[riskId]` · `/api/events` ·
`/api/simulate/advance`
