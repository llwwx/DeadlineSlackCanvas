"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { analyze, render } = require("../core.cjs");
const fixture = require("../examples/fixture.json");
const variant = require("../examples/variant.json");
const config = require("../config.json");

test("the default browser control reproduces the complete published example", () => {
  const expected = require("../examples/fixture.report.json");
  const snapshot = structuredClone(fixture);
  assert.deepEqual(analyze(fixture, config.default), expected);
  assert.deepEqual(fixture, snapshot);
  assert.doesNotMatch(render(expected), /\b(?:NaN|Infinity|undefined)\b/);
  for (const data of [fixture, variant]) {
    for (const arg of config.options?.map(([v]) => v) ?? [config.min, config.default, config.max]) {
      const r = analyze(data, arg);
      assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
      assert.equal(render(r), render(analyze(data, arg)));
    }
  }
});
test("a non-object root or missing required field cannot produce a report", () => {
  for (const d of [null, false, 0, [], "text"]) assert.throws(() => analyze(d));
  for (const field of Object.keys(fixture)) {
    const data = structuredClone(fixture);
    delete data[field];
    assert.throws(() => analyze(data), field);
  }
});

test("critical branch switches at the exact duration tie, regardless of input order", () => {
  const at = analyze(fixture, 2 / 3);
  assert.equal(at.summary.scenario_finish, 12);
  const reversed = analyze({ ...fixture, tasks: [...fixture.tasks].reverse() }, 0);
  assert.deepEqual(reversed.summary, at.summary);
  assert.equal(reversed.details.scenario.find((t) => t.id === "Train").duration, 0);
  assert.deepEqual(analyze(fixture, 2).summary, {
    baseline_finish: 15,
    scenario_finish: 24,
    time_saved: -9,
    deadline_slack: -11,
  });
  assert.equal(analyze(fixture).summary.time_saved, 0);
});

test("unknown tasks, duplicate dependencies, indirect cycles and nonfinite timing are rejected", () => {
  const task = (id, deps = [], duration = 0) => ({ id, duration, deps });
  const spec = { target: "x", deadline: 0, tasks: [task("x")] };
  assert.equal(analyze(spec).summary.deadline_slack, 0);
  for (const tasks of [
    [],
    [task("x", ["y"])],
    [task("x"), task("x")],
    [task("x", ["y", "y"]), task("y")],
    [task("x", ["y"]), task("y", ["x"])],
    [task("x", [], -1)],
    [task("x", [], Infinity)],
  ])
    assert.throws(() => analyze({ ...spec, tasks }));
  for (const value of [false, -1, 2.1, NaN, Infinity]) assert.throws(() => analyze(spec, value));
  assert.throws(
    () => analyze({ ...spec, tasks: [task("x", [], Number.MAX_VALUE)] }, 2),
    /overflow/,
  );
  const tasks = Array.from({ length: 200 }, (_, i) => task(String(i)));
  assert.equal(analyze({ ...spec, target: "0", tasks }).details.scenario.length, 200);
  assert.throws(() => analyze({ ...spec, target: "0", tasks: [...tasks, task("200")] }));
});
