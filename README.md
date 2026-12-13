# SuperBench browser edition

[Run a benchmark](https://demetri3.github.io/SuperBench/) · [SuperBench Community](https://superbench-community.shinygrain16.chatgpt.site) · [Main project](https://github.com/Demetri3/SuperBench)

Run CPU, GPU and memory workloads, scan a device with permission, inspect display colors, and compare results. Every run uses a warm-up and three measured passes. Leaving the tab or canceling stops the worker. Download the JSON before closing the tab to keep local measurements.

## Investigate stutter

1. Open [My device](https://demetri3.github.io/SuperBench/#device). Optionally enter your CPU, graphics adapter, memory in GB, OS, driver and refresh rate. You can also start with a consent-based scan. Check estimates manually.
2. In [Optimize](https://demetri3.github.io/SuperBench/#optimize), choose your operating system, device type, workload, symptom and reliability pattern. Add utilization, display sync and target FPS if known. **Build my plan** produces a prioritized local checklist. Crashes or shutdowns take priority over tuning. Download the plan as JSON to keep a copy.
3. On a stable device, compare the same warm scene before and after one reversible change. In **Compare 1% lows**, paste the raw frame duration column in milliseconds, using decimal points. Leave out timestamps, headers and FPS values. The comparator accepts 100–60,000 frames per capture within 600,000 characters. Use at least 1,000 frames and repeat each condition.
4. In [Games](https://demetri3.github.io/SuperBench/#games), choose a title and compare the desktop Windows device report with the publisher’s reference tiers. The catalog covers Ghost of Tsushima Director’s Cut, God of War Ragnarök, Hogwarts Legacy and VALORANT. Open the publisher link for full requirements. An unconfirmed result means the available data does not support an estimate.

The advisor uses local rules. It does not call an AI provider, upload your answers or capture files, change settings or add estimated FPS to rankings. The device report is separately available for optional publication. **Reset answers** clears the questionnaire and can repopulate the OS from the report. Use **Clear captures** and **Clear details** separately.

## Motion and apps

The animated terrain and scroll reveals pause automatically during tests. Choose **Pause motion** in the hero to turn motion off in this tab, or use the system reduced-motion setting.

The [Windows and Android test clients](https://github.com/Demetri3/SuperBench/tree/main/native/apps) share these workloads. Measurements come from the platform WebView. Device fields can also come from supported operating system APIs. These labels indicate the source claimed by the client.

Choose **Save to account** to store a private device independently of a benchmark. Pick the correct device class and select fields, review the transfer, then sign in and confirm on Community. You can remove profiles in My account. Published results retain their own details until separately deleted. **Delete all my SuperBench data** clears the private profiles, public entries and handle on Community.

## Publish and compare

1. Run a benchmark and choose **Publish result**. A spread above 20% makes a run ineligible. Repeat under more consistent conditions.
2. Choose the correct device class and inspect the exact data. Hardware fields are optional. Select only the fields you want to share.
3. Approve the transfer to SuperBench Community, then sign in with ChatGPT. The selected draft crosses in a URL fragment and stays in session storage during sign-in.
4. Choose a public handle, review the data again and approve publication. Your public entry includes the handle, device class, workload, measurements, duration, submission time, and any hardware details you selected.
5. In **Rankings**, filter by workload and device class and choose up to four results. The leaderboard calculates each user's best eligible median and breaks ties by the earliest submission and then its ID. Scores are self-reported. A public handle, exact browser measurements and selected device details may distinguish a user.
6. On the Community site, open your account to delete individual results or remove your handle and all public entries.

The GitHub Pages branch serves static files. The companion site uses ChatGPT sign-in, a Cloudflare Worker, and a D1 database. Signed-in sessions are scoped to the community domain. The original FastAPI project and its accounts are separate.

## Development

Serve this directory over HTTP to test local features.

```sh
node --test advisor.test.mjs  # Node 24
python3 -m http.server 3000
```

GitHub Pages publishes the root of the **gh-pages** branch. The public leaderboard permits cross-origin reads from the GitHub Pages origin. Private operations and public writes run on the community origin.

[Methodology](METHODOLOGY.md) · [WebAssembly source](bench/integer.wat) · [GPLv3](LICENSE)

Copyright © 2026 [@Demetri3](https://github.com/Demetri3). Original SuperBench materials are licensed under GNU GPL version 3. [Lucide](Lucide-LICENSE.txt), [Inter](fonts/Inter-LICENSE.txt), and [JetBrains Mono](fonts/JetBrainsMono-LICENSE.txt) retain their own licenses.
