# Benchmark methodology, revision 1

## GitHub Pages and SuperBench Community

The browser edition offers eight workloads and three measured passes per run. The UI and the community service use the median of the raw rates. A public entry requires three finite positive rates, a duration within the 90-second limit, a device category, a valid public handle and relative spread at most 20%. The server ranks the best eligible score per signed-in account within each version and device class. Higher rates rank first. Ties favor the earlier posting and then the entry ID. Rankings show up to 100 accounts in each group.

These public results are self-reported. Graphics entries describe browser execution, which can use software rendering. The test does not verify an adapter or native game performance. Posted details and device classes are user-selected. Local comparisons show percentage differences relative to the first selected measurement. Every result retains its own three pass values.

### Local advice and game targets

The advisor uses deterministic rules. Reported instability takes priority, followed by symptom-specific checks, workload and utilization, memory pressure, device power and display cadence. A suggested cap is an experiment. It cannot establish a fault or promise an improvement. Treat browser refresh estimates as uncertain. Frame times entered manually do not enter a leaderboard.

For N frame durations in milliseconds, average FPS is 1000 divided by the arithmetic mean. The 1% low uses the same formula on the longest ceil(N / 100) durations. P99 is the ascending sample at one-based rank ceil(0.99 × N). The over-budget rate counts durations strictly greater than 1000 / target FPS. Percentage changes use the before value as denominator. Budget miss rates use percentage points. Avoid mixing scenes, measurement tools, warm-up states or frame generation modes.

The four publisher tables in [games.js](games.js) include links to their original sources, consulted December 13, 2026. A target requires manually entered listed desktop CPU and GPU models, sufficient RAM and a Windows 10 or 11 entry. Each model receives the highest tier naming that model within the selected title. The estimate takes the highest tier supported by all three components, assuming higher-tier parts can meet lower presets. Unlisted variants and browser memory estimates remain unknown. Confirm Windows edition, architecture, build, storage, VRAM, graphics features and other requirements separately. These targets have no bearing on actual measured 1% lows.

The following sections document the broader server-backed research platform. Available workloads and ranking rules differ by edition.

## Protocol

A workload definition identifies its source implementation, category, parameters, unit and scoring revision. The definitions endpoint publishes the supported list. One unrecorded warm-up precedes three, five, seven or thirty measured passes according to the selected suite. Benchmarks run serially. The two-worker workload uses exactly two dedicated child workers and includes worker startup time. Each workload has a 90-second safety timeout.

The browser stops workers on cancellation, navigation or a hidden tab. A partially completed suite produces no saved series. OPFS tests use one random, application-prefixed temporary filename and at most 4 MiB of file contents. Cleanup runs after completion, rejection or cancellation. A browser process crash can leave an origin-private temporary file until site data is cleared.

## Measured workloads

| Workload family | Protocol and unit |
| --- | --- |
| Integer | Fixed 1,800,000-step 32-bit linear-congruential recurrence in JS or a separately versioned WASM kernel. Millions of loop iterations per second. |
| Floating point | 600,000 square-root recurrence steps per batch. Millions of iterations per second. |
| Matrix | Dense 64 × 64 floating-point matrix multiplication. Two arithmetic operations per inner iteration, reported as MFLOP/s. |
| Physics | 8,192 one-dimensional particles, 128 integration steps, fixed acceleration and inelastic boundary updates. Millions of particle steps per second. |
| Compression | Deterministic 1 MiB input, gzip compression and decompression. Original bytes divided by elapsed round-trip time. |
| Cryptography | SHA-256 of 4 MiB with Web Crypto. Decimal MB/s. |
| Memory | 16 copies of 16 MiB, sequential typed-array reads, a shuffled 262,144-element dependency chain and allocation with page touching. Reports effective managed-environment throughput. |
| WebGL 2 | Fixed full-screen triangle, 640 × 360 pixels, a 32-iteration fragment shader, 32 synchronized frames per pass. One pixel readback completes each frame. |
| WebGPU | 262,144 unsigned integers with 128 recurrence steps per element. Dispatch completion and readback are included. This workload has its own identity and unit. |
| Storage | Browser-managed sequential write/read round trip or 64 deterministic random 4 KiB reads. Browser caches, filesystem buffering and platform behavior affect results. |
| Network | Same-origin 1 MiB upload/download requests and a small request-rate test. Explicit data-transfer confirmation is required. Request timing includes browser and server overhead. |
| Native reference | Python 200,000-step 32-bit recurrence with five measured passes. Its workload ID separates native Python performance from browser results. |

CPU and memory batches run sufficiently long to reduce timer quantization. Numerical throughput is a measure of the defined work. A “Mops/s” unit counts this workload's iterations rather than a CPU instruction count. Engine optimizations, scheduling, browser privacy protections and garbage collection affect the outcome.

## Scoring and uncertainty

For rates, each pass records completed work divided by elapsed seconds. The server recalculates the score as the median of the pass values and rounds to three decimal places. There is no cross-hardware composite score. Network measurements never enter hardware rankings.

Relative spread is `(max − min) / median`. A spread above 0.20 marks limited confidence. This threshold is a quality indicator, not proof of authenticity. A client may misreport its hardware or measured values. Run tickets and idempotency prevent replay of an accepted upload. They do not attest that a client performed the workload.

For captured WebGL frame times, average FPS is frame count divided by elapsed seconds. A low-FPS statistic uses `1000 / mean(slowest ceil(N × fraction) frame times in milliseconds)`. Fractions are 0.01 and 0.001. Small series give imprecise tail estimates. Throughput uses elapsed pass time and includes synchronization overhead.

Discovery groups complete configuration hashes within one workload version. Each group shows its sample and contributor counts, median, and empirical 10th and 90th percentiles. Those percentiles describe dispersion. Unknown fields earn zero match weight. CPU and GPU each have weight 4, memory capacity 2, and other selected fields 1.

Personalized analysis matches CPU, GPU, RAM, device category and workload. Repeated runs first collapse to one median per independent contributor. At least five other contributors are required before estimating a cohort baseline. A fixed-seed bootstrap with 500 resamples estimates a 95% percentile interval for the median. Convenience sampling, systematic bias and hidden confounders remain.

## Ranking and interpretation

Eligible records are public, use a supported version, pass the variance threshold and declare a device category. Publication requires email verification. GPU render-path uncertainty and network workloads currently preclude competitive ranking. Eligible scores sort descending, ties sort by earliest submission then stable run ID. Each user occupies one place within the selected board.

Use the same device category, workload revision and scoring algorithm. Driver, power and OS dashboards show associations among submitted records sharing CPU, GPU and RAM. Current cooling, tuning, browser version, thermal state and background work can explain differences. A large observed effect alone does not establish a cause. Native gaming, power and temperature require measurements from suitable native instrumentation.
