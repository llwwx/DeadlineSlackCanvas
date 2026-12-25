<div align="center">

<img src="assets/banner.svg" alt="DeadlineSlackCanvas · Find the task that can move the finish date." width="960">

**Find the task that can move the finish date.**

<img src="assets/badges.svg" alt="Node.js 22+ · 0BSD">

**English** · [简体中文](README.zh-CN.md) · [Download ZIP](https://github.com/llwwx/DeadlineSlackCanvas/archive/refs/heads/main.zip) · [CI](https://github.com/llwwx/DeadlineSlackCanvas/actions/workflows/ci.yml) · [Issues](https://github.com/llwwx/DeadlineSlackCanvas/issues)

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
3. Use **Open local JSON** or edit the JSON directly, then click **Analyze**. **Download report** saves `report.json`.

[Example A](examples/fixture.json) · [Example B](examples/variant.json) · [Browser screenshot](assets/demo.png)

<img src="assets/demo.svg" alt="Node.js · fixture.json · Finish time · Train × 0.5" width="960">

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
