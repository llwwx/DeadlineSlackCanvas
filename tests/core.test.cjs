const assert = require("node:assert/strict");
const { analyze, render } = require("../core.cjs");
const fixture = require("../examples/fixture.json"),
  variant = require("../examples/variant.json");
const test = require("node:test");
test("domain oracle", () => {
  const r = analyze(fixture, 0.5);
  assert.equal(r.summary.baseline_finish, 15);
  assert.equal(r.summary.scenario_finish, 12);
  assert.equal(r.summary.time_saved, 3);
  assert.equal(analyze(variant, 0.5).summary.time_saved, 0);
  assert.equal(
    analyze(fixture, 1).details.scenario.find((x) => x.id === "Train").deadline_slack,
    -2,
  );
  assert.throws(() =>
    analyze({ ...fixture, tasks: [{ id: "Train", duration: 1, deps: ["Train"] }] }, 1),
  );
});
test("both examples and deterministic output", () => {
  for (const data of [fixture, variant]) {
    const a = analyze(data, 0.5);
    assert.deepEqual(a, analyze(data, 0.5));
    assert.equal(a.schema_version, 1);
    assert.doesNotThrow(() => JSON.stringify(a));
    assert.equal(typeof render(a), "string");
  }
});
test("invalid input", () => {
  assert.throws(() => analyze({}, 0.5));
});
