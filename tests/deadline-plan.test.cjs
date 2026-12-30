"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { analyze, deadlinePlan, renderPlan } = require("../core.cjs");
const fixture = require("../examples/fixture.json");
const variant = require("../examples/variant.json");
const config = require("../config.json");
test("side report is reproducible, serializable and leaves the input unchanged", () => {
  for (const d of [fixture, variant]) {
    const copy = structuredClone(d);
    const x = deadlinePlan(d, config.default);
    assert.deepEqual(d, copy);
    assert.deepEqual(x, JSON.parse(JSON.stringify(x)));
    assert.deepEqual(x, deadlinePlan(copy, config.default));
    assert.doesNotMatch(renderPlan(x), /\b(?:undefined|NaN|Infinity)\b/);
  }
  assert.throws(() => deadlinePlan(null));
});

test("a duration cap survives a change in critical branch", () => {
  const plan = deadlinePlan(fixture, 0.5);
  assert.equal(plan.max_duration, 7);
  assert.equal(plan.minimum_cut, 2);
  assert.equal(plan.earliest_finish, 12);
  assert.deepEqual(plan.critical, ["Data", "Review", "Release"]);
  assert.equal(plan.scenario_meets, true);
  assert.equal(deadlinePlan(fixture, 1).scenario_meets, false);
  assert.deepEqual(deadlinePlan(fixture, 2 / 3).critical, ["Data", "Train", "Review", "Release"]);
});
test("shrinking a bypassed task cannot fix an impossible schedule", () => {
  const plan = deadlinePlan(variant, 0);
  assert.equal(plan.possible, false);
  assert.equal(plan.remaining_gap, 2);
  assert.equal(plan.minimum_cut, null);
  assert.equal(plan.max_duration, null);
});
test("cap agrees with direct schedule evaluation across integer budgets", () => {
  for (let deadline = 0; deadline <= 22; deadline++) {
    const d = { ...fixture, deadline };
    const plan = deadlinePlan(d);
    for (let duration = 0; duration <= 18; duration++) {
      const direct = analyze({
        ...d,
        tasks: d.tasks.map((t) => (t.id === d.target ? { ...t, duration } : t)),
      }).summary.scenario_finish;
      assert.equal(direct <= deadline, plan.possible && duration <= plan.max_duration);
    }
  }
  const zero = { tasks: [{ id: "a", duration: 0, deps: [] }], target: "a", deadline: 0 };
  assert.equal(deadlinePlan(zero).minimum_cut, 0);
  assert.throws(() => deadlinePlan({ ...zero, target: "?" }));
});

test("documented diagnostic matches the complete standalone export", () => {
  const expected = require("../examples/deadline-plan.json");
  assert.deepEqual(deadlinePlan(fixture, config.default), expected);
});
