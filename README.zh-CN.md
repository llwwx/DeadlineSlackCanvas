<div align="center">

<img src="assets/banner.zh-CN.svg" width="100%" alt="DeadlineSlackCanvas · 缩短哪一步，才能提前完工？">

[English](README.md) · **简体中文** · [下载 ZIP](https://github.com/llwwx/DeadlineSlackCanvas/archive/refs/heads/main.zip) · [CI](https://github.com/llwwx/DeadlineSlackCanvas/actions/workflows/ci.yml) · [反馈问题](https://github.com/llwwx/DeadlineSlackCanvas/issues)

**反推赶上截止时间需要缩短多少工期，识别单个任务再提速也救不了的关键路径。**

</div>

> **1 分钟上手** · [下载并解压](https://github.com/llwwx/DeadlineSlackCanvas/archive/refs/heads/main.zip)，双击 [index.html](index.html)，选择 **Example A · Reachable**。全程离线。
>
> 发布期限为 **13** 时，示例 A 只需把 Train 从 9 缩到 **7**。将倍率设为 0.5，完工时间从 15 变为 12。切到示例 B，可以看到只缩短 Review 仍会逾期 2 个时间单位。

时长使用相同单位，仅考虑依赖顺序，不模拟资源争抢。 [查看输入](examples/fixture.json) · [核对结果](examples/deadline-plan.json)

[下载演示视频 · 37.6 秒 · 1080p · 3.2 MB](https://github.com/llwwx/DeadlineSlackCanvas/releases/download/showcase-20261230/deadline-slack-canvas-demo.mp4) · [双语字幕](https://github.com/llwwx/DeadlineSlackCanvas/releases/download/showcase-20261230/deadline-slack-canvas-demo.vtt) · [实测导出 `deadline-plan.json`](https://github.com/llwwx/DeadlineSlackCanvas/releases/download/showcase-20261230/deadline-plan.json) · [发布页](https://github.com/llwwx/DeadlineSlackCanvas/releases/tag/showcase-20261230)

<a href="https://github.com/llwwx/DeadlineSlackCanvas/releases/tag/showcase-20261230"><img src="assets/preview.webp" alt="压缩哪项任务才能按时交付？" width="100%"></a>

解压仓库后，双击 [assets/watch.html](assets/watch.html) 可按章节播放，也可选取已下载的 MP4 离线观看。

<div align="center">

[使用场景](#使用场景) · [快速开始](#快速开始) · [计算方法](#计算方法) · [输入与输出](#输入与输出) · [适用边界](#适用边界) · [开发验证](#开发验证) · [许可](#许可)

</div>

## 使用场景

发布必须同时等训练与审核结束。把其中任一任务减半听起来都有用，实际只有一项改变了截止余量。

- 把所有工期相加会忽略并行执行。
- 优化后，决定完工时间的分支可能发生切换。
- 局部任务缩短后，整体计划仍可能逾期。

<img src="assets/concept.zh-CN.svg" alt="Train 缩短了 4.5 个时间单位，Release 仍须等 Review 完成。" width="960">

## 快速开始

1. [下载并解压 ZIP](https://github.com/llwwx/DeadlineSlackCanvas/archive/refs/heads/main.zip)，在解压目录内双击 [index.html](index.html)。页面可独立离线运行，无需安装 Node.js、注册账号或启动服务器。
2. 将 **Target duration multiplier** 保持为 `0.5`。**Example A** 缩短 Train，完工时间为 12。**Example B** 缩短 Review，完工时间仍为 15。两者截止时间均为 13。
3. 用 **Open JSON** 载入本地 JSON，也可直接修改输入框。点击 **Analyze**，再用 **Download report** 保存 `report.json`。

**读图提示** · 切换 **Original duration** 和 **Zero duration**。即使训练不耗时，仍需等待评审。圆点标出调整后的关键任务。

[示例 A](examples/fixture.json) · [示例 B](examples/variant.json) · [浏览器截图](assets/demo.png)

<img src="assets/demo.zh-CN.svg" alt="Node.js · fixture.json · 完成时间 · Train × 0.5" width="960">

### 单独缩短此任务能否按时完工

在 **Example A** 下点击 **Save deadline-plan.json**，即可单独下载[示例明细](examples/deadline-plan.json)。**Download report** 仍导出原版 v1 报告。

先将目标任务时长置零，检查其他分支是否妨碍按时完工。若仍逾期，`minimum_cut` 与 `max_duration` 均为 `null`。否则基准时长加上该任务的期限余量就是时长上限。关键任务随倍率变化，包含并列任务。页面数字有舍入，下载保留原数值。

用 Node.js 22 或更高版本在仓库根目录调用 `deadlinePlan`，核对示例 A 的 `minimum_cut`，预期输出 `2`。

```sh
node -p "require('./core.cjs').deadlinePlan(require('./examples/fixture.json'), 0.5).minimum_cut"
```

## 计算方法

正向遍历时，每项任务在所有前驱完成后立即开始。反向遍历时，从截止时间和后继最晚开始时间中取较早者，减去本项工期。最晚开始减最早开始即任务余量。

分析器运行两轮，第二轮只缩放 `target` 的工期。截止余量为负表示该情景将逾期。

在仓库根目录使用 Node.js 22 或以上版本运行以下命令。

```sh
node -p "JSON.stringify(require('./core.cjs').analyze(require('./examples/fixture.json'), 0.5).summary)"
```

可把以下代码保存为仓库根目录的 `check.cjs`，运行 `node check.cjs` 接入 CI。断言针对示例 A，换数据时应相应调整。

```js
const { analyze } = require('./core.cjs');
const data = require('./examples/fixture.json');
const r = analyze(data, 0.5);
console.log(r.summary);
if (r.summary.deadline_slack < 0) process.exitCode = 1;
```

## 输入与输出

| 字段 | 约束 |
| --- | --- |
| `tasks` | 1–200 项任务，每项有唯一非空 `id`、有限非负 `duration` 和无重复的已知前驱 `deps`，依赖不能成环。 |
| `target` | 要调整的单项任务 ID。 |
| `deadline` | 与工期同单位的有限非负时间。 |

**Target duration multiplier** · 0–2 (滑块步长 0.1). 网页初始值为 `0.5`，API 默认值为 `1`。

示例 A 是完整的输入对象。调用 `analyze` 时把控件值作为第二个参数传入。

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

[预期报告](examples/fixture.report.json) 的版本为 `schema_version: 1`，包含 `summary`、`details` 和 `artifact`。`details.base` 与 `details.scenario` 列出各项的开始、结束、持续时间和截止余量。图中显示前 100 项情景任务，报告保留全部任务。此工具只导出报告，`artifact` 为 `null`。

## 适用边界

模型假定并行资源充足、工期固定且前项结束后后项才能开始。资源排队、工作日历和工期波动需另行处理。

示例使用合成数据。浏览器打开的文件上限为 3,000,000 字节。输入在当前标签页内处理，导出的报告可能包含输入值。请使用唯一的 JSON 键和有限数值。编辑器使用 JavaScript 的 `JSON.parse`，重复键只保留最后一个值。

## 开发验证

<img src="assets/badges.zh-CN.svg" alt="Node.js 22+ · 0BSD">

[CI](.github/workflows/ci.yml) 覆盖 Linux、Windows、macOS 及 Node.js 22、24，无需安装第三方包。

```sh
npm test
npm run build
git diff --exit-code -- index.html
npm pack --dry-run
```

修改 [core.cjs](core.cjs) 或 [src](src/) 后，重新生成并一同提交 [index.html](index.html)。在干净的检出目录运行上述检查，可发现生成页与源码不同步的问题。反馈问题时请附最小合成示例。

[测试](tests/) · [贡献指南](CONTRIBUTING.md) · [更新记录](CHANGELOG.md)

## 许可

[0BSD](LICENSE)
