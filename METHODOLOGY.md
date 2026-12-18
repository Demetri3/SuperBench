# SuperBench browser methodology · SB1

The full benchmark measures three tasks in the current browser. A score of **1,000** matches the reference level across the suite. A score of **1,500** means 1.5 times the reference performance on this mix of tasks. Individual tasks can vary considerably. Device names, estimated RAM, thread counts, resolution and other profile fields never add points.

Compare scores from the same test and revision. Browser engines, software rendering, power limits, cooling and background activity can all affect the result. Use a consistent browser, power source and power mode, close busy apps, keep the page visible and let the device cool between runs. Repeat a surprising result before drawing conclusions.

## How the full score works

Each workload runs in a dedicated worker. A warm-up is discarded, then three timed passes produce three rates. SuperBench takes the middle rate after sorting and divides it by that workload’s fixed reference rate. The three ratios carry equal weight in the geometric mean.

| SB1 task, in run order | Reference for 1,000 points | Work per batch or pass |
| --- | ---: | --- |
| Integer throughput (`cpu-int-v1`) | 500 Mops/s | One worker executes 1,800,000 steps of a 32-bit recurrence per batch. |
| Memory copy (`mem-copy-v1`) | 10 GB/s | Each batch copies a 16 MiB typed array 16 times. The rate counts bytes copied once. |
| WebGL 2 rendering (`gpu-webgl-v1`) | 250 FPS | Each pass draws 32 frames at 640 × 360 with a 32-iteration fragment shader. One pixel per frame is read back to wait for completion. |

```text
SB1 = round(1000 × cube_root((integer / 500) × (copy / 10) × (rendering / 250)))
```

For example, 1,000 Mops/s, 10 GB/s and 250 FPS give ratios of 2, 1 and 1. The full score is **1,260**. Doubling all three rates doubles the unrounded score. Individual scores use `round(1000 × median / reference)`. The full score uses the original ratios and rounds once at the end.

The reference rates set the scale. They do not represent a market average, a percentile, a tested reference device or a conversion to another benchmark. Scores can exceed four digits. A change to the suite, formula or scale requires a new version.

Integer and copy batches repeat for at least 70 ms per pass to limit timer noise. The graphics test includes synchronization and browser overhead and can run on a software renderer. Its offscreen FPS cannot predict in-game FPS or display refresh rate. If any of the three tests is missing, SuperBench withholds the full score. When CPU and memory complete but WebGL 2 fails, the site returns a separate **Core** result. You can also choose Core directly. Its workload ID is `core1` and its formula is `round(1000 × sqrt((integer / 500) × (copy / 10)))`. It uses the same first six raw rates, per-task quality checks and references as the full suite. Compare Core runs only with other Core runs. No substitute graphics value enters a ranking.

## Additional individual tests

| Test | Reference for 1,000 points | What the rate includes |
| --- | ---: | --- |
| WebAssembly (`cpu-wasm-v1`) | 500 Mops/s | The integer recurrence compiled to WebAssembly, with repeated batches lasting at least 70 ms per pass. |
| Two workers (`cpu-multi-v1`) | 200 Mops/s | Two parallel 1,800,000-step kernels, including worker startup. |
| WebGPU (`gpu-webgpu-v1`) | 25,000 Mops/s | Compute dispatch over 262,144 integers with 128 recurrence steps each, including synchronization and readback. |
| Sequential reads (`mem-stream-v1`) | 4 GB/s | Summing a 16 MiB typed array in order. |
| Random access (`mem-random-v1`) | 100 Mreads/s | Traversing a deterministic shuffled chain of 262,144 dependent reads. |

Mops/s counts millions of defined calculation steps per second. GB/s uses decimal gigabytes. Memory tests include cache and JavaScript runtime effects. These additional tests stay separate from SB1. Equal point values on different tests indicate equal ratios to their respective references.

## Reproducibility and ranking

Each workload has a 90-second time limit. The page stops a run on cancellation, navigation or a hidden tab. A complete SB1 submission contains nine raw rates grouped by task in the order above. Each group must contain three positive finite values no larger than 10 billion in its own units.

Relative spread is `(maximum − minimum) / median` within a single task. For SB1 the largest of the three spreads controls eligibility. A spread above 20% means the result is too variable for the leaderboard. Three passes can highlight noise but cannot establish a statistical confidence interval.

Community recalculates results from the submitted rates. It ranks complete SB1 runs by integer score and individual workloads by median throughput before display rounding. Each account contributes its best eligible entry in the selected group. Equal results favor the earlier posting, then the entry ID. The board shows up to 100 entries. Results are self-reported. Recalculating a score cannot verify the hardware, device class or execution.

See [scoring code](score.js), [test cases](score.test.mjs) and [worker code](bench-worker.js). The separate [FastAPI research platform](https://github.com/Demetri3/SuperBench/blob/main/docs/METHODOLOGY.md) uses its own catalog and ranking rules.

## Method references

- [SPEC CPU 2017 overview, Q15–Q18](https://www.spec.org/cpu2017/Docs/overview.html) explains the use of median results, reference ratios and geometric means. SuperBench uses its own workloads and constants.
- [MDN WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) describes the synchronization cost of CPU pixel readback.
- [Speedometer test instructions](https://browserbench.org/Speedometer3.1/instructions.html) describe how background activity, battery power and heat can influence browser tests.

## Local advice and game targets

The advisor uses deterministic rules. Reported instability takes priority, followed by symptom-specific checks, workload and utilization, memory pressure, device power and display cadence. A suggested cap is an experiment. It cannot establish a fault or promise an improvement. Treat browser refresh estimates as uncertain. Frame times entered manually do not enter a leaderboard.

For N frame durations in milliseconds, average FPS is 1000 divided by the arithmetic mean. The 1% low uses the same formula on the longest ceil(N / 100) durations. P99 is the ascending sample at one-based rank ceil(0.99 × N). The over-budget rate counts durations strictly greater than 1000 / target FPS. Percentage changes use the before value as denominator. Budget miss rates use percentage points. Avoid mixing scenes, measurement tools, warm-up states or frame generation modes.

The four publisher tables in [games.js](games.js) include links to their original sources, consulted December 13, 2026. A target requires manually entered listed desktop CPU and GPU models, sufficient RAM and a Windows 10 or 11 entry. Each model receives the highest tier naming that model within the selected title. The estimate takes the highest tier supported by all three components, assuming higher-tier parts can meet lower presets. Unlisted variants and browser memory estimates remain unknown. Confirm Windows edition, architecture, build, storage, VRAM, graphics features and other requirements separately. These targets have no bearing on actual measured 1% lows.
