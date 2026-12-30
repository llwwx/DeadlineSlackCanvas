"use strict";
const need = (condition, message) => {
  if (!condition) throw Error(message);
};
const finite = (x) => typeof x === "number" && Number.isFinite(x);
const str = (x) => typeof x === "string" && x.trim().length > 0;
const esc = (x) =>
  String(x).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const result = (summary, details, artifact = null) => ({
  schema_version: 1,
  summary,
  details,
  artifact,
});
function table(headers, rows, heat = null) {
  return (
    '<div class="scroll"><table><thead><tr>' +
    headers.map((h) => '<th scope="col">' + esc(h) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (r, i) =>
          "<tr>" +
          r
            .map(
              (v, j) =>
                "<td" +
                (heat && heat[i]?.[j] !== null
                  ? ' style="background:rgba(71,202,180,' +
                    Math.max(0, Math.min(0.75, heat[i][j] * 0.75)) +
                    ')"'
                  : "") +
                ">" +
                esc(v === null ? "—" : v) +
                "</td>",
            )
            .join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}
function bars(rows, scale) {
  return (
    '<div class="barlist">' +
    rows
      .slice(0, 100)
      .map(
        (r) =>
          '<div class="barrow"><span>' +
          esc(r.label) +
          '</span><div class="track"><i style="left:' +
          (100 * r.start) / scale +
          "%;width:" +
          (100 * (r.end - r.start)) / scale +
          '%"></i></div><b>' +
          esc(r.value) +
          "</b></div>",
      )
      .join("") +
    "</div>"
  );
}

function analyze(d, factor = 1) {
  const tasks = d.tasks;
  need(
    Array.isArray(tasks) &&
      tasks.length > 0 &&
      tasks.length <= 200 &&
      finite(d.deadline) &&
      d.deadline >= 0 &&
      finite(factor) &&
      factor >= 0 &&
      factor <= 2,
    "Invalid schedule",
  );
  const map = new Map();
  for (const t of tasks) {
    need(
      str(t.id) &&
        !map.has(t.id) &&
        finite(t.duration) &&
        t.duration >= 0 &&
        Array.isArray(t.deps) &&
        Array.from(t.deps).every(str) &&
        new Set(t.deps).size === t.deps.length,
      "Invalid task",
    );
    map.set(t.id, t);
  }
  need(
    map.has(d.target) && tasks.every((t) => t.deps.every((x) => map.has(x))),
    "Unknown dependency or target",
  );
  function schedule(mult) {
    const done = new Map(),
      order = [];
    while (order.length < tasks.length) {
      const ready = tasks.filter((t) => !done.has(t.id) && t.deps.every((k) => done.has(k)));
      need(ready.length, "Dependency cycle");
      for (const t of ready) {
        const start = Math.max(0, ...t.deps.map((k) => done.get(k).end)),
          duration = t.duration * (t.id === d.target ? mult : 1);
        need(Number.isFinite(start + duration), "Schedule overflow");
        const r = { id: t.id, start, end: start + duration, duration };
        done.set(t.id, r);
        order.push(r);
      }
    }
    const finish = Math.max(...order.map((t) => t.end));
    const late = new Map();
    for (const r of [...order].reverse()) {
      const successors = tasks.filter((t) => t.deps.includes(r.id));
      const latest = Math.min(d.deadline, ...successors.map((t) => late.get(t.id))) - r.duration;
      need(Number.isFinite(latest - r.start), "Slack overflow");
      late.set(r.id, latest);
    }
    return { finish, rows: order.map((t) => ({ ...t, deadline_slack: late.get(t.id) - t.start })) };
  }
  const base = schedule(1),
    what = schedule(factor);
  return result(
    {
      baseline_finish: base.finish,
      scenario_finish: what.finish,
      time_saved: base.finish - what.finish,
      deadline_slack: d.deadline - what.finish,
    },
    { base: base.rows, scenario: what.rows, target: d.target, deadline: d.deadline },
  );
}
function render(r) {
  const a = r.details.scenario,
    scale = Math.max(1, r.summary.baseline_finish, r.summary.scenario_finish, r.details.deadline);
  return bars(
    a.map((t) => ({
      label: t.id,
      start: t.start,
      end: t.end,
      value: t.deadline_slack.toFixed(2) + " slack",
    })),
    scale,
  );
}

// Every path either contains the target once or bypasses it entirely.
// Its baseline deadline slack therefore gives the duration budget on target paths.
function deadlinePlan(d, factor = 1) {
  const { summary, details } = analyze(d, factor);
  const target = details.base.find((t) => t.id === d.target);
  const current = details.scenario.find((t) => t.id === d.target);
  const fastest = analyze(d, 0).summary.scenario_finish;
  const feasible = fastest <= d.deadline;
  const limit = feasible ? Math.max(0, target.duration + target.deadline_slack) : null;
  const reduction = feasible ? Math.max(0, target.duration - limit) : null;
  return {
    task: d.target,
    baseline_duration: target.duration,
    scenario_duration: current.duration,
    earliest_finish: fastest,
    deadline: d.deadline,
    possible: feasible,
    max_duration: limit,
    minimum_cut: reduction,
    remaining_gap: Math.max(0, fastest - d.deadline),
    scenario_meets: summary.scenario_finish <= d.deadline,
    critical: details.scenario
      .filter(
        (t) =>
          Math.abs(t.deadline_slack - summary.deadline_slack) <=
          1e-12 * Math.max(Math.abs(d.deadline), summary.scenario_finish),
      )
      .map((t) => t.id),
  };
}
function renderPlan(x) {
  const value = (v) => Number(v.toPrecision(7));
  const lead = x.possible
    ? "Cut at least <strong>" +
      value(x.minimum_cut) +
      "</strong> from the baseline · " +
      esc(x.task) +
      " ≤ " +
      value(x.max_duration)
    : "Even with zero duration, the schedule misses by <strong>" +
      value(x.remaining_gap) +
      "</strong>";
  return (
    '<div class="insight">' +
    lead +
    '<span class="accent">' +
    (x.scenario_meets ? "On time" : "Late") +
    "</span></div>" +
    '<p class="helper">Earliest possible finish ' +
    value(x.earliest_finish) +
    " · Deadline " +
    value(x.deadline) +
    '</p><p class="helper">Critical now · ' +
    x.critical.map(esc).join(" · ") +
    "</p>"
  );
}

if (typeof module !== "undefined") module.exports = { analyze, render, deadlinePlan, renderPlan };
