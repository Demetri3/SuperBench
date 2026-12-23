# SuperBench browser methodology

## SB Network · net-http-1

After confirmation, the browser contacts the SuperBench Community endpoint without account cookies. One warm-up is excluded. HTTP latency is the median of eight sequential round trips in milliseconds. Jitter is the mean absolute difference between adjacent samples in collection order. The browser then downloads three 2 MiB generated responses and uploads three 512 KiB generated buffers. The total payload is 7.5 MiB plus probes, acknowledgements and network overhead. The service counts uploaded bytes and discards them. The hosting service receives ordinary request information, including the connecting IP address.

Each rate in decimal Mbps equals (bytes × 8) / (elapsed milliseconds × 1,000). Report the median for each direction. Timing includes HTTP processing and response completion. A failed, canceled, truncated or timed-out transfer discards the run. Compare under consistent Wi-Fi, VPN and device conditions. These short single-stream measurements depend on the route to Community, server work and browser overhead. They cannot establish maximum line capacity, ICMP ping, packet loss or latency to a particular game server. No hardware points are awarded.

## SB2 preview 1

**Run benchmark** starts the local SB2 preview after confirmation. The score measures work completed through the browser. A device name, reported capacity or worker count never earns points. This preview has provisional scale anchors, pending measurements on a representative sample of real devices.

| Component | Reference rate | Weight |
| --- | ---: | ---: |
| Single worker | 500 Mops/s | 15% |
| Parallel CPU | 2,000 Mops/s | 20% |
| Neon Pass, WebGL 2 at 640 × 360 | 120 FPS | 25% |
| Memory copy | 10 GB/s | 15% |
| Web apps | 200 updates/s | 15% |
| Gzip input | 50 MB/s | 10% |

Divide each rate by its reference. Raise each ratio to its weight expressed as a fraction and multiply all six terms. Multiply by 10,000 and round once. Matching all six references gives 10,000. Doubling only graphics gives 11,892. The score is withheld if any rate is invalid or missing. Select Core separately if graphics are unavailable. Never mix SB2 with SB1, Core or other revisions.

SB2 runs CPU scaling, the existing memory copy worker, Neon Pass, web and gzip in sequence. No API substitution is allowed in the scored scene. All components except graphics discard a warm-up and use the median of three rates per setting. A change to the protocol, formula or reference rates requires a new revision. The raw rates, graphics samples and selected settings are in the JSON export under `local_previews`. The existing `results` array retains its SB1 format. Single-run previews stay local. Only an explicitly approved ranked submission is sent to Community.

### Ranked protocol and calibration

The separate workload `sb2-preview-1-ranked` performs three consecutive full runs. It groups rates by component in table order, with the three observations of each component adjacent. The service rejects invalid rates, missing or extra values and a maximum within-component spread above 20%. It recalculates SB2 from the six medians and ignores client-supplied scores. This check cannot authenticate a device or independently verify timing. The quick preview and all external sources are excluded.

Within each device class or across all classes, the leaderboard counts the best eligible score per account. The calibration sample instead takes the latest published ranked submission per account and includes up to 500 most recent contributors. The panel reports each component’s median across these submissions. For even counts it averages the middle two values. It updates on refresh after publication or deletion. Hardware text searches only filter the visible leaderboard. A self-selected sample can overrepresent enthusiasts or particular browsers, and it cannot establish a population percentile. The scale remains provisional and frozen for this revision.

[BrowserBench](https://browserbench.org/Speedometer3.1/instructions.html) describes run conditions and [SPEC](https://www.spec.org/cpu2026/docs/overview.html) discusses medians and geometric aggregation. SuperBench defines its own workloads. The [Notebookcheck reference table](reference.json) records Speedometer 3.0 values only. Each row links its original comparison or database and, for laptops, the review used for its date. There is no conversion from Speedometer to SB2.

### Workloads

- **Multi-Core** measures a dependent 32-bit integer mix in batches of 100,000 steps for at least 100 ms per worker. Divide total steps by elapsed wall time including message overhead. Test 1 and 2 workers, then 4, 8 and 16 up to browser-reported concurrency. Two workers may time-share a core. The highest parallel median supplies the parallel rate. Divide this by the single-worker rate for speedup and divide speedup by the winning worker count for efficiency.
- **Gaming** renders an original procedural scene with perspective, reflected light and animated road markings. Five untimed draws precede 120 fixed camera samples. FPS is 1,000 divided by mean synchronized draw time in milliseconds. The 1% low uses the slowest two draws, so it is sensitive to outliers. WebGL 2 includes readback. WebGPU includes copying the preview and waiting for submitted work. Neither includes deliberate scheduling gaps. These rates do not predict a game’s FPS. Compare matching APIs and resolutions only. Auto prefers WebGPU and starts fresh with WebGL 2 on failure. Stability stops on a late failure instead of repeating a long run.
- **Stability** loops the scene for 5, 10 or 20 minutes. Divide the lowest five-second window FPS by the highest and multiply by 100. A 60 FPS minimum and 80 FPS maximum give 75% stability. This measures variation, which can have many causes. It cannot diagnose heat or throttling. Long runs increase power use. Cancel or hide the tab to stop.
- **Web** performs 60 search, sort, text replacement and chart updates per pass on 4,000 generated records. It forces layout of 100 chart rows in a fixed viewport. Timing excludes deliberate yields and does not measure paint latency.
- **Compression** measures decimal MB of uncompressed input per second for 32,768 generated JSON rows. Decoding and byte-for-byte verification occur outside the timed interval.
- **AI** classifies 1,024 synthetic 8 × 8 digit or empty tiles per batch with a trained logistic regression model. WebAssembly supplies the main rate. WebGPU includes readback and is reported separately when verified. Each pass runs at least 75 ms. The separate text test measures tokenization, projection and normalization of 512 synthetic phrases into a ten-dimensional latent semantic space. Model training is reproducible with `tasks-train.py`. These small workloads do not predict large language model speed.

### Verification

Run `node --test *.test.mjs` and rebuild the static page as described in the README. Run SB2 twice on a visible tab and confirm the second result shows a delta. Change graphics API or resolution and verify unlike runs stay separate. Cancel Stability and verify it leaves no record. Export JSON and recompute SB2 from the six rates. Check that SB1 and Core still offer their existing community actions.

## SB1 and Core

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
