# SuperBench browser edition

[Run a benchmark](https://demetri3.github.io/SuperBench/) · [SuperBench Community](https://superbench-community.shinygrain16.chatgpt.site) · [Main project](https://github.com/Demetri3/SuperBench)

**Run benchmark** opens SB2, a local preview with a provisional 10,000-point reference. It combines single-worker CPU, parallel CPU, WebGL 2 graphics, memory copy, web app updates and gzip compression. See [the methodology](METHODOLOGY.md) for weights, units and verification.

Under **Benchmarks**, choose Gaming, Stability, Multi-Core, Web, AI or Compression to inspect an individual workload. Compare matching runs within the tab or download their measurements under **Results**. AI and Stability are independent of the SB2 score. For public rankings choose **Run SB2 Ranked**, **Run SB1**, **Run Core** or an eligible component test. SB1, Core and the original individual tests also support share links.

Keep the tab visible. Closing the dialog, canceling, or leaving the tab stops a run. Download JSON to retain measurements after closing the tab.

## Track performance and contribute

1. **[Run SB2 Ranked](https://demetri3.github.io/SuperBench/#benchmarks)** starts three consecutive SB2 runs after confirmation. Keep the browser focused, close background apps and use consistent power and cooling. The six component medians determine the score. You can inspect the result privately before deciding whether to publish.
2. **[Performance history](https://demetri3.github.io/SuperBench/#results)** charts comparable runs by test, revision and settings. Compare recent runs, inspect individual points and track changes from the first to the latest result. Choose **Save on this device** to retain up to 200 summaries in this browser. Save again after new runs. **Clear history** removes the chart and its saved copy. Deleting a Community account does not clear browser storage.
3. **[Community rankings](https://demetri3.github.io/SuperBench/#rankings)** compares personal bests. Publishing a ranked result also contributes its measurements to the calibration panel. The panel uses the latest published result per contributor, shows the sample size and medians by device class, and offers a JSON download. The 10,000-point reference stays fixed.
4. **External benchmarks** lists 13 published Speedometer 3.0 measurements from Notebookcheck with direct source links, dates and browser versions where available. Filter the [reference dataset](reference.json) by phone, tablet or laptop on the rankings page. These measurements have their own units and never enter the SB2 leaderboard.

## Understand and compare community scores

- **SB1** gives equal weight to CPU integer throughput, memory copy bandwidth and synchronized WebGL 2 rendering. Each three-pass median is divided by a fixed reference rate. The geometric mean of the ratios is multiplied by 1,000 and rounded once. An SB1 score of 1,500 indicates 1.5 times the reference performance across this suite.
- **Core** uses the same CPU and memory tests on a separate scale. Select Core directly or use the automatic fallback when WebGL 2 cannot finish. Compare Core with Core and SB1 with SB1.
- **Individual tests** retain their raw speeds and versioned rankings. Open Raw measurements on a suite to inspect every pass. Results describe the browser environment and cannot predict a particular game's frame rate.
- **Compare** opens the public board with your local run selected. Pick up to three other compatible runs. For a private comparison between devices, use **Results → Share link**. Anyone with that link can read the test ID and rates. The receiving page recalculates the score and offers the same test. No account, device profile or publication is required.
- **Scan device** asks permission before reading browser-exposed details. You can also request a scan in the start dialog. Estimates are labeled, manual edits are preserved, and specifications never affect points.

See [methodology and scale constants](METHODOLOGY.md) for the formulas, limitations and reference sources.

## Investigate stutter

1. Open [My device](https://demetri3.github.io/SuperBench/#device). Optionally enter your CPU, graphics adapter, memory in GB, OS, driver and refresh rate. You can also start with a consent-based scan. Check estimates manually.
2. In [Optimize](https://demetri3.github.io/SuperBench/#optimize), choose your operating system, device type, workload, symptom and reliability pattern. Add utilization, display sync and target FPS if known. **Build my plan** produces a prioritized local checklist. Crashes or shutdowns take priority over tuning. Download the plan as JSON to keep a copy.
3. On a stable device, compare the same warm scene before and after one reversible change. In **Compare 1% lows**, paste the raw frame duration column in milliseconds, using decimal points. Leave out timestamps, headers and FPS values. The comparator accepts 100–60,000 frames per capture within 600,000 characters. Use at least 1,000 frames and repeat each condition.
4. In [Games](https://demetri3.github.io/SuperBench/#games), choose a title and compare the desktop Windows device report with the publisher’s reference tiers. The catalog covers Ghost of Tsushima Director’s Cut, God of War Ragnarök, Hogwarts Legacy and VALORANT. Open the publisher link for full requirements. An unconfirmed result means the available data does not support an estimate.

The advisor uses local rules. It does not call an AI provider, upload your answers or capture files, change settings or add estimated FPS to rankings. The device report is separately available for optional publication. **Reset answers** clears the questionnaire and can repopulate the OS from the report. Use **Clear captures** and **Clear details** separately.

## Motion and apps

The animated landscape pauses automatically during tests. Choose **Pause animation** in the hero to turn motion off in this tab, or use the system reduced-motion setting.

The [Windows and Android test clients](https://github.com/Demetri3/SuperBench/tree/main/native/apps) share these workloads. Measurements come from the platform WebView. Device fields can also come from supported operating system APIs. These labels indicate the source claimed by the client.

Choose **Save to account** to store a private device independently of a benchmark. Pick the correct device class and select fields, review the transfer, then sign in and confirm on Community. You can remove profiles in My account. Published results retain their own details until separately deleted. **Delete all my SuperBench data** clears the private profiles, public entries and handle on Community.

## Publish and compare

1. Run SB2 Ranked, SB1, Core or a supported individual test and choose **Publish result**. A spread above 20% makes a run ineligible. Repeat under more consistent conditions.
2. Choose the correct device class and inspect the exact data. Hardware fields are optional. Select only the fields you want to share.
3. Approve the transfer to SuperBench Community, then sign in with ChatGPT. The selected draft crosses in a URL fragment and stays in session storage during sign-in.
4. Choose a public handle, review the data again and approve publication. Your public entry includes the handle, device class, workload, measurements, duration, submission time, and any hardware details you selected.
5. In **Rankings**, filter by workload and device class and choose up to four results. The leaderboard calculates each user's best eligible score and breaks ties by the earliest submission and then its ID. Scores are self-reported. A public handle, exact browser measurements and selected device details may distinguish a user.
6. On the Community site, open your account to delete individual results or remove your handle and all public entries.

The GitHub Pages branch serves static files. The companion site uses ChatGPT sign-in, a Cloudflare Worker, and a D1 database. Signed-in sessions are scoped to the community domain. The original FastAPI project and its accounts are separate.

## Development

The public site uses Next.js static generation. The React page and shared HTML templates live under `web/`. The build writes `index.html` at the root for GitHub Pages. Browser modules run directly, with the Next.js client runtime disabled to avoid hydration work during testing. Commit the regenerated HTML whenever the page source changes.

The [SCSKiller](https://scskiller.com/) reference inspired the large headline and instrument layout. [Speedometer](https://browserbench.org/Speedometer3.1/) informed the short start flow and expandable measurement details. The [Next.js static export guide](https://nextjs.org/docs/app/guides/static-exports) describes the deployment model. Motion respects reduced-motion preferences and has an explicit pause control following [W3C guidance](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html).

Use Node.js 24 and serve the repository root over HTTP for local testing.

```sh
npm ci --prefix web
npm run build --prefix web
node --test *.test.mjs
python3 -m http.server 3000
```

GitHub Pages publishes the root of the **gh-pages** branch. The public leaderboard permits cross-origin reads from the GitHub Pages origin. Private operations and public writes run on the community origin.

[Methodology](METHODOLOGY.md) · [WebAssembly source](bench/integer.wat) · [GPLv3](LICENSE)

Copyright © 2026 [@Demetri3](https://github.com/Demetri3). Original SuperBench materials are licensed under GNU GPL version 3. [Lucide](Lucide-LICENSE.txt), [Inter](fonts/Inter-LICENSE.txt), and [JetBrains Mono](fonts/JetBrainsMono-LICENSE.txt) retain their own licenses.
