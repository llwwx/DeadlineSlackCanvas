<div align="center">

<img src="assets/banner.svg" width="100%" alt="DeadlineSlackCanvas · Which task can move the finish date?">

**English** · [简体中文](README.zh-CN.md) · [Download ZIP](https://github.com/llwwx/DeadlineSlackCanvas/archive/refs/heads/main.zip) · [CI](https://github.com/llwwx/DeadlineSlackCanvas/actions/workflows/ci.yml) · [Issues](https://github.com/llwwx/DeadlineSlackCanvas/issues)

**Find how much a task must shrink to meet a deadline. See when another critical path makes the target impossible.**

</div>

> **One-minute demo** · [Download and extract the ZIP](https://github.com/llwwx/DeadlineSlackCanvas/archive/refs/heads/main.zip), open [index.html](index.html) and select **Example A · Reachable**. Everything runs offline.
>
> Plan a release due at **13**. In Example A, cutting Train from 9 to **7** is enough. Set the multiplier to 0.5 and the finish moves from 15 to 12. Switch to Example B to see why shortening Review alone misses by 2.

Durations share one unit. Precedence is enforced, resource contention is outside the model. [See the input](examples/fixture.json) · [Check the result](examples/deadline-plan.json)

**Earlier interface** · [Download demo · 31.7 s · 1080p · 2.9 MB](https://github.com/llwwx/DeadlineSlackCanvas/releases/download/demo-20261230/deadline-slack-canvas-demo.mp4) · [Bilingual captions](https://github.com/llwwx/DeadlineSlackCanvas/releases/download/demo-20261230/deadline-slack-canvas-demo.vtt) · [Actual export `deadline-plan.json`](https://github.com/llwwx/DeadlineSlackCanvas/releases/download/demo-20261230/deadline-plan.json) · [Release](https://github.com/llwwx/DeadlineSlackCanvas/releases/tag/demo-20261230)

<a href="https://github.com/llwwx/DeadlineSlackCanvas/releases/tag/demo-20261230"><img src="assets/preview.webp" alt="Which task can actually rescue a late schedule?" width="880"></a>

Open [assets/watch.html](assets/watch.html) in your local copy to play by chapter or watch a downloaded MP4 offline.

<div align="center">

[Why it helps](#why-it-helps) · [Quick start](#quick-start) · [How it works](#how-it-works) · [Input and output](#input-and-output) · [Limits](#limits) · [Development](#development) · [License](#license)

</div>

## Why it helps

A release needs both training and review. Cutting either duration in half sounds useful, but only one change moves the deadline margin.

- Summing every duration hides parallel work.
- The longest branch can switch after an optimization.
- A shorter task can still leave the whole plan late.

<img src="assets/concept.svg" alt="Train saves 4.5 time units, but Release still has to wait for Review." width="960">

## Quick start

1. [Download and extract the ZIP](https://github.com/llwwx/DeadlineSlackCanvas/archive/refs/heads/main.zip). Open [index.html](index.html) **from the extracted folder**. The single page runs offline without Node.js, an account or a server.
2. Keep **Target duration multiplier** at `0.5`. **Example A** shortens Train and finishes at 12. **Example B** shortens Review and still finishes at 15. Both have deadline 13.
3. Use **Open JSON** or edit the JSON directly, then click **Analyze**. **Download report** saves `report.json`.

**Reading the view** · Compare **Original duration** with **Zero duration**. Even with no training time, Review still has to finish. The dots mark critical tasks in the revised plan.

[Example A](examples/fixture.json) · [Example B](examples/variant.json) · [Browser screenshot](assets/demo.png)

<img src="assets/demo.svg" alt="Node.js · fixture.json · Finish time · Train × 0.5" width="960">

### Can this task meet the deadline?

On **Example A**, click **Save deadline-plan.json** for the [separate diagnostic file](examples/deadline-plan.json). **Download report** still exports the original v1 report.

A zero-duration run tests whether other branches block the deadline. If that run is already late, `minimum_cut` and `max_duration` are `null`. Otherwise the baseline duration plus its deadline slack sets the upper bound. The critical set follows the current multiplier and includes ties. Display precision is rounded. The exported data retains full numeric values.

From the project root with Node.js 22 or newer, check `minimum_cut` for Example A using `deadlinePlan`. Expected output is `2`.

```sh
node -p "require('./core.cjs').deadlinePlan(require('./examples/fixture.json'), 0.5).minimum_cut"
```

## How it works

A forward pass starts each task at the latest finish of its dependencies. A reverse pass subtracts each duration from the earlier of the deadline and its successors’ latest starts. Task slack is latest start minus earliest start.

The analyzer runs twice. Only `target` receives the multiplier in the second run. Negative deadline slack means the scenario finishes late.

Run the following from the repository root using Node.js 22 or newer.

```sh
node -p "JSON.stringify(require('./core.cjs').analyze(require('./examples/fixture.json'), 0.5).summary)"
```

A small CI check for Example A can use the same analyzer. Save this as `check.cjs` in the repository root and run `node check.cjs`. The condition is specific to this example.

```js
const { analyze } = require('./core.cjs');
const data = require('./examples/fixture.json');
const r = analyze(data, 0.5);
console.log(r.summary);
if (r.summary.deadline_slack < 0) process.exitCode = 1;
```

## Input and output

| Field | Contract |
| --- | --- |
| `tasks` | 1–200 tasks with unique nonblank `id`, finite nonnegative `duration` and a `deps` array of distinct known IDs. No cycles. |
| `target` | ID of the single task to scale. |
| `deadline` | Finite nonnegative time in the same unit as durations. |

**Target duration multiplier** · 0–2 (slider step 0.1). The browser starts at `0.5`. The API default is `1`.

Example A is a complete input object. Pass the control value as the second argument to `analyze`.

```json
{
  "tasks": [
    {
      "id": "Data",
      "duration": 4,
      "deps": []
    },
    {
      "id": "Train",
      "duration": 9,
      "deps": [
        "Data"
      ]
    },
    {
      "id": "Review",
      "duration": 6,
      "deps": [
        "Data"
      ]
    },
    {
      "id": "Release",
      "duration": 2,
      "deps": [
        "Train",
        "Review"
      ]
    }
  ],
  "target": "Train",
  "deadline": 13
}
```

The [expected report](examples/fixture.report.json) uses `schema_version: 1` and contains `summary`, `details` and `artifact`. `details.base` and `details.scenario` contain each start, end, duration and deadline slack. The chart shows the first 100 scenario tasks. The report includes every task. This tool exports the report only (`artifact: null`).

## Limits

The model assumes unlimited parallel resources, fixed durations and finish-to-start dependencies. Resource queues, working calendars and uncertainty are outside this calculation.

The examples are synthetic. Files opened in the browser are limited to 3,000,000 bytes. Data stays in the tab until you save a report. Reports may contain your input values. Use distinct JSON keys and finite numbers. The editor uses JavaScript `JSON.parse` and duplicate keys keep the last value.

## Development

<img src="assets/badges.svg" alt="Node.js 22+ · 0BSD">

[CI](.github/workflows/ci.yml) covers Node.js 22 and 24 on Linux, Windows and macOS. No packages are required.

```sh
npm test
npm run build
git diff --exit-code -- index.html
npm pack --dry-run
```

Edit [core.cjs](core.cjs) or [src](src/) and rebuild before committing [index.html](index.html). The diff check detects a stale generated page on a clean checkout. Include a minimal synthetic example in a bug report.

[Tests](tests/) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

## License

[0BSD](LICENSE)
