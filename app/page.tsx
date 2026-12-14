import Link from "next/link";

const PROBLEMS = [
  "Cascading disruptions — a clogged filter starves a furnace, a starved furnace trips a compressor — are detected after they hit output, cargo commitments or cost",
  "Unit teams rely on fragmented reports, manual escalation and experience-based judgment across distillation, hydrotreating, reforming and blending",
  "Existing dashboards show what happened — never what happens next, or what to do",
  "Late root-cause identification means off-spec cargo, flaring, overtime and unhappy customers",
];
const ANSWERS = [
  "Early signals pulled from equipment, quality, hydrogen/material, workforce and cargo streams — before the shift report",
  "Every risk is scored with its cause attached: no black boxes, no fragmented spreadsheets",
  "Risks ranked by business impact in dollars, so the loudest alarm is never the wrong one",
  "Each role gets its own view: managers decide, supervisors act, maintenance fixes — with one shared workflow",
];

const STEPS = [
  ["Synthetic refinery data generator", "Equipment status, throughput, quality, hydrogen/material and workforce streams emit one simulated plant-hour every 6 seconds, with scripted disruption stories — filter clogging, hydrogen shortfall, off-spec crude slate — the refinery is genuinely alive during the demo."],
  ["Data processing", "Timestamps cleaned, trip reasons normalized, and every equipment item and process unit reduced to six rolling indicators: trip frequency, trend, spec drift, hydrogen runway, crew gap, cargo pressure."],
  ["ML intelligence engine", "Statistical anomaly detection (equipment-stress z-score σ), weighted multi-factor risk prediction (0–100, every point decomposable to its source factor), and EWMA + linear-trend forecasting of throughput shortfall."],
  ["Decision intelligence", "Impact = risk × throughput × unit value × order priority. Alerts auto-raise on threshold, rank by dollars — not noise — and move through NEW → ACKNOWLEDGED → ESCALATED → RESOLVED with a full audit trail."],
  ["Explanation layer", "Indicator vectors become plain language: what is driving the score, what it will cost, and the three actions that change the outcome."],
  ["Role dashboards", "One intelligence core, three lenses — Plant Manager, Production Supervisor, Maintenance — updating live as data lands."],
];

export default function Landing() {
  return (
    <main>
      <nav className="lnav">
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <span style={{ width: 9, height: 9, borderRadius: 9, background: "var(--accent)", boxShadow: "0 0 0 3px rgba(113,112,255,0.18)", display: "inline-block" }} />
          <b style={{ color: "var(--ink)", fontSize: 14.5, letterSpacing: "-0.2px" }}>PulseGuard</b>
          <span className="badge">Early Warning for Production</span>
        </div>
        <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
          <a className="nlink" href="#problem">Problem</a>
          <a className="nlink" href="#approach">How it works</a>
          <a className="nlink" href="#roles">Roles</a>
          <Link className="btn primary" href="/login">Sign in</Link>
        </div>
      </nav>

      <section className="hero">
        <h1>In a refinery, disruptions announce themselves <em>too late</em>.</h1>
        <p className="lead">
          A petroleum refinery runs continuously — distillation, hydrotreating, reforming,
          blending — and every stage feeds the next. PulseGuard watches the plant's operational
          streams continuously, scores what is about to go wrong by the money it will cost, and
          hands each team the actions that change the outcome — hours before the shift report
          would even notice.
        </p>
        <div className="rowflex">
          <Link className="btn primary" href="/login" style={{ padding: "8px 18px", minHeight: 36 }}>Sign in to the plant →</Link>
          <Link className="btn" href="/login" style={{ padding: "8px 18px", minHeight: 36 }}>Watch it live</Link>
        </div>
        <p className="faint mono" style={{ fontSize: 11.5, marginTop: 14 }}>
          Demo build — synthetic refinery data streams live, 1 simulated hour every 6 seconds.
        </p>
      </section>

      <section className="lsection" id="problem">
        <h2>THE PROBLEM</h2>
        <h3 className="big">Refineries fight yesterday's fires.</h3>
        <p className="body">
          Filter clogging, heat-exchanger fouling, hydrogen shortfalls, off-spec crude slates,
          compressor trips — by the time an operator sees them, they are already cascading
          downstream and costing money. And the tooling in place makes it worse:
        </p>
        <div className="pain">
          <div>
            <h4>Today</h4>
            <ul>{PROBLEMS.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
          <div>
            <h4 className="good">With PulseGuard</h4>
            <ul>{ANSWERS.map((a) => <li key={a} className="g">{a}</li>)}</ul>
          </div>
        </div>
      </section>

      <section className="lsection" id="approach">
        <h2>HOW WE BUILT IT</h2>
        <h3 className="big">Six layers, streaming end to end.</h3>
        <p className="body" style={{ marginBottom: 16 }}>
          Every layer below is implemented in the working build — not slideware. Data enters,
          gets processed, scored, explained, and lands on the right person's screen in seconds.
        </p>
        <div>
          {STEPS.map(([t, d], i) => (
            <div className="step" key={t}>
              <span className="n">0{i + 1}</span>
              <div>
                <b>{t}</b>
                <span>{d}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="lsection" id="roles">
        <h2>WHO SEES WHAT</h2>
        <h3 className="big">Same refinery. Three decisions.</h3>
        <div className="grid g3" style={{ marginTop: 18 }}>
          <div className="card">
            <h2>REFINERY MANAGER</h2>
            <p style={{ fontSize: 13.5, color: "var(--ink2)" }}>Unit risk heatmap, exposure ranked in dollars, escalations and 24h trends. Decides what the refinery worries about first.</p>
          </div>
          <div className="card">
            <h2>SUPERVISOR</h2>
            <p style={{ fontSize: 13.5, color: "var(--ink2)" }}>Impact-ranked alert feed with the "why" attached, action checklists, acknowledge and escalate in one click. Acts now.</p>
          </div>
          <div className="card">
            <h2>MAINTENANCE</h2>
            <p style={{ fontSize: 13.5, color: "var(--ink2)" }}>Equipment ranked by risk, stress anomaly flags, failure signals and the work-order queue. Opens the right exchanger, filter or compressor first.</p>
          </div>
        </div>
        <div className="card" style={{ marginTop: 10, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
          <p style={{ fontSize: 13.5, color: "var(--ink2)" }}>
            <b style={{ color: "var(--ink)" }}>The 90-second claim:</b> a traditional dashboard shows a 3,200-bbl shortfall at end of shift.
            PulseGuard showed it at 9 AM — with the cause, the dollar impact, and three options.
          </p>
          <Link className="btn primary" href="/login" style={{ flexShrink: 0 }}>Sign in →</Link>
        </div>
      </section>

      <footer className="lfoot">
        <span className="faint" style={{ fontSize: 12 }}>⚡ PulseGuard — hackathon build · petroleum refinery early warning · synthetic data streams live</span>
        <span className="faint mono" style={{ fontSize: 11.5 }}>Fischbach &amp; Walsh, "Problem choice and decision trees", Cell 2024 · Supabase auth</span>
      </footer>
    </main>
  );
}
