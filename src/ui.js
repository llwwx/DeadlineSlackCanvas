"use strict";
const $ = (id) => document.getElementById(id);
const field = $("input"),
  state = $("status"),
  metrics = $("metrics"),
  chart = $("chart"),
  output = $("output"),
  option = $("option");
let last = null;
let revision = 0;
let pendingRaw = false;

function val() {
  return option.type === "range" ? Number(option.value) : option.value;
}
function clearResults(message, invalid = false) {
  revision++;
  last = null;
  for (const key of ["download", "artifact", "exportExtra"]) $(key).disabled = true;
  for (const el of [metrics, chart, output, $("diagnostic")]) el.replaceChildren();
  $("overview").replaceChildren();
  $("resultBlock").hidden = true;
  state.textContent = message;
  state.className = invalid ? "status error" : "status";
}
function card(key, value) {
  const label = document.createElement("small");
  const labels = {};
  label.textContent = labels[key] ?? key.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
  const text = document.createElement("b");
  const rate = [].includes(key);
  if (typeof value !== "number") text.textContent = value === null ? "—" : String(value);
  else {
    text.title = String(value);
    text.textContent = rate ? Number((value * 100).toFixed(2)) + "%" : Number(value.toPrecision(6));
    if (text.textContent.length > 9) text.textContent = value.toExponential(3);
  }
  const node = document.createElement("div");
  node.className = "card";
  if (!text.title) text.title = text.textContent;
  node.append(label, text);
  return node;
}
function run() {
  clearResults("Analyzing…");
  if (option.type === "range") $("value").textContent = String(val());
  try {
    const data = JSON.parse(field.value);
    const r = analyze(data, val());
    const extra = deadlinePlan(data, val());
    metrics.replaceChildren(...Object.entries(r.summary).map(([key, value]) => card(key, value)));
    chart.innerHTML = render(r);
    $("diagnostic").innerHTML = renderPlan(extra);
    output.textContent = JSON.stringify(r, null, 2);
    drawOverview(data, r, extra);
    $("resultBlock").hidden = false;
    pendingRaw = false;

    last = { report: r, extra };
    $("download").disabled = false;
    $("artifact").disabled = !r.artifact;
    $("exportExtra").disabled = false;
    state.textContent = "Ready · computed locally";
  } catch (error) {
    clearResults("Invalid input · " + error.message, true);
  }
}
function setSample(data, id) {
  field.value = JSON.stringify(data, null, 2);
  for (const key of ["fixture", "variant"]) $(key).setAttribute("aria-pressed", String(id === key));
  run();
}
function edited(message) {
  clearResults(message);
  for (const key of ["fixture", "variant"]) $(key).setAttribute("aria-pressed", "false");
}
function save(name, type, content) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$("run").onclick = run;
$("fixture").onclick = () => setSample(samples.fixture, "fixture");
$("variant").onclick = () => setSample(samples.variant, "variant");
option.addEventListener("input", () => {
  if (!pendingRaw) run();
});
field.addEventListener("input", () => {
  pendingRaw = false;
  edited("Edited · run analysis");
});
$("download").onclick = () =>
  last && save("report.json", "application/json", JSON.stringify(last.report, null, 2));
$("exportExtra").onclick = () =>
  last && save("deadline-plan.json", "application/json", JSON.stringify(last.extra, null, 2));
$("artifact").onclick = () => {
  const artifact = last?.report.artifact;
  if (artifact) save(artifact.name, artifact.type, artifact.content);
};
$("file").addEventListener("change", async () => {
  const file = $("file").files[0];
  if (!file) return;
  // Let the same file be selected again after an edit or rejection.
  $("file").value = "";
  edited("Reading file…");
  const id = revision;
  try {
    need(file.size <= 3000000, "File exceeds 3 MB");
    const bytes = await file.arrayBuffer();
    if (id !== revision) return;
    field.value = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    run();
  } catch (error) {
    if (id === revision) clearResults("File rejected · " + error.message, true);
  }
});

// Build the overview from the same analysis that drives the downloadable report.
// Insert source values as text, even when a label happens to contain markup.
function drawOverview(data, report, extra) {
  const target = $("overview");
  target.replaceChildren();
  const { details, summary } = report;
  const number = (v) => Number(v.toPrecision(5)).toString();
  function item(parent, tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = String(text);
    parent.append(el);
    return el;
  }
  const heading = item(target, "div", "viewhead");
  function caption(name, note) {
    item(heading, "h3", "", name);
    item(heading, "span", "viewnote", note);
  }

  const rows = details.scenario;
  const initial = new Map(details.base.map((x) => [x.id, x]));
  const span = Math.max(summary.baseline_finish, summary.scenario_finish, details.deadline) || 1;
  const critical = new Set(extra.critical);
  caption(
    "Plan comparison",
    rows.length > 8 ? "First 8 tasks" : "Deadline " + number(details.deadline),
  );
  for (const row of rows.slice(0, 8)) {
    const line = item(target, "div", "timeline");
    const title = item(line, "span", "task");
    item(title, "b", "", row.id);
    if (critical.has(row.id)) {
      title.classList.add("critical");
      title.title = "Critical in the revised schedule";
      item(title, "span", "sr", "Critical in the revised schedule");
    }
    const rail = item(line, "div", "rail");
    for (const task of [initial.get(row.id), row]) {
      const band = item(rail, "i", task === row ? "trial" : "base");
      band.style.left = (task.start / span) * 100 + "%";
      band.style.width = (task.duration / span) * 100 + "%";
      band.title = task.id + " · " + number(task.start) + " – " + number(task.end);
    }
    const due = item(rail, "i", "deadline");
    due.style.left = (details.deadline / span) * 100 + "%";
    item(line, "code", "", number(initial.get(row.id).end) + " → " + number(row.end));
  }
  const legend = item(target, "div", "legend");
  item(legend, "span", "swatch baseline", "Original");
  item(legend, "span", "swatch", "Scenario");
  item(legend, "span", "swatch warning", "Deadline");
  item(legend, "span", "critical", "Critical now");
  const compare = item(target, "div", "compare");
  item(
    compare,
    "span",
    "",
    extra.task + " · " + number(extra.baseline_duration) + " → " + number(extra.scenario_duration),
  );
  for (const [label, value] of [
    ["Original duration", 1],
    ["Zero duration", 0],
  ]) {
    const action = item(compare, "button", "", label);
    action.type = "button";
    action.setAttribute("aria-pressed", String(val() === value));
    action.addEventListener("click", () => {
      option.value = value;
      option.dispatchEvent(new Event("input", { bubbles: true }));
      target
        .querySelectorAll(".compare button")
        [value === 1 ? 0 : 1]?.focus({ preventScroll: true });
    });
  }
}

$("openFile").addEventListener("click", () => $("file").click());
window.analyze = analyze;
setSample(samples.fixture, "fixture");
