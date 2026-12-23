import { rankedPasses, rankedSummary, rankedId } from "./ranked.mjs";
import { sb2, components, revision } from "./sb2.mjs";

export const tests = {
  sb2: [
    "SB2",
    "Six-component score",
    "Measure CPU scaling, memory, 3D graphics, web apps and gzip. Uses the browser’s worker count and WebGL 2 at 640 × 360. All six rates are required.",
  ],
  "sb2-ranked": [
    "SB2 Ranked",
    "Three consecutive runs",
    "Run SB2 three times using WebGL 2 and the reported worker count. Stay on this tab, close other apps and keep power settings constant. A maximum spread over 20% prevents publication. Publishing is optional.",
  ],
  network: [
    "SB Network",
    "Download, upload, latency & jitter",
    "Connect to SuperBench Community for 9 HTTP probes and 6 transfers. Uses 7.5 MiB of generated test data plus network overhead. Your IP is visible to the service. No personal files are sent. Data charges may apply.",
  ],
  gaming: [
    "SB Gaming",
    "3D flythrough",
    "Render Neon Pass. Compare synchronized FPS and 1% lows at the same resolution and graphics API. These are scene measurements, not game FPS.",
  ],
  stability: [
    "SB Stability",
    "Sustained graphics",
    "Loop Neon Pass and compare the slowest and fastest intervals. Sustained load can heat your device and drain the battery. Stop at any time.",
  ],
  multi: [
    "SB Multi-Core",
    "Worker scaling",
    "Use the browser’s reported worker count to test parallel throughput with up to 16 workers. Worker counts may differ from physical cores.",
  ],
  web: [
    "SB Web",
    "App responsiveness",
    "Measure search, editing, chart and layout updates with a fixed local dataset.",
  ],
  ai: [
    "SB AI",
    "Local inference",
    "Classify digit tiles and embed synthetic hardware phrases. The main rate uses WebAssembly. WebGPU is measured separately when available.",
  ],
  compression: [
    "SB Compression",
    "Gzip throughput",
    "Compress a fixed input with the browser’s gzip encoder.",
  ],
};
export const localRuns = [];
const fmt = (n) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });
export async function execute(
  id,
  { signal, progress, stage, width, minutes, backend, memory },
) {
  const started = performance.now();
  if (id === "sb2-ranked") {
    const runs = [];
    for (let i = 0; i < 3; i++) {
      signal.throwIfAborted();
      runs.push(
        await execute("sb2", {
          signal,
          stage,
          width: 640,
          minutes: 0,
          backend: "webgl2",
          memory,
          progress: (fraction, label) =>
            progress((i + fraction) / 3, "Run " + (i + 1) + " of 3 · " + label),
        }),
      );
    }
    const passes = rankedPasses(runs.map((r) => r.rates));
    const summary = rankedSummary(passes);
    if (!summary) throw Error("Invalid SB2 rates. Repeat the test.");
    const metrics = {};
    for (const [key, [name, , , unit]] of Object.entries(components))
      metrics[name] = fmt(summary.rates[key]) + " " + unit;
    metrics["Maximum spread"] = fmt(summary.spread * 100) + "%";
    return {
      workload: id,
      revision: rankedId,
      config: runs[0].config,
      unit: "SB2 points",
      value: summary.score,
      metrics,
      passes,
      rates: summary.rates,
      spread: summary.spread,
      duration_ms: Math.round(performance.now() - started),
      measured_at: new Date().toISOString(),
    };
  }
  const parts = {};
  const plan =
    id === "sb2" ? ["multi", "memory", "gaming", "web", "compression"] : [id];
  for (const [i, key] of plan.entries()) {
    signal.throwIfAborted();
    const partProgress = (fraction, status) =>
      progress((i + fraction) / plan.length, status);
    partProgress(0, tests[key]?.[0] || "Memory copy");
    const frame = document.createElement("div");
    stage.replaceChildren(frame);
    const args = { signal, progress: partProgress, stage: frame };
    if (key === "gaming" || key === "stability") {
      const { gaming } = await import("./graphics.mjs");
      signal.throwIfAborted();
      const canvas = document.createElement("canvas");
      frame.append(canvas);
      parts[key] = await gaming({ ...args, canvas, width, minutes, backend });
    } else if (key === "network") {
      const { network } = await import("./network.mjs");
      parts.network = await network(args);
    } else if (key === "memory") {
      const batch = await memory();
      parts.memory = {
        rate: [...batch.passes].sort((a, b) => a - b)[1],
        samples: batch.passes,
      };
    } else {
      const tasks = await import("./tasks.mjs");
      signal.throwIfAborted();
      parts[key] = await tasks[key](args);
    }
    signal.throwIfAborted();
    if (!Number.isFinite(parts[key].rate) || parts[key].rate <= 0)
      throw Error("Incomplete measurement. Please retry.");
  }
  const rates = Object.fromEntries(plan.map((key) => [key, parts[key].rate]));
  if (parts.multi) rates.single = parts.multi.single;
  const detail = parts[id];
  const metrics = {};
  let value, unit;
  if (id === "sb2") {
    value = sb2(rates);
    if (!value) throw Error("SB2 needs six valid measurements.");
    unit = "SB2 points";
    for (const [key, [title, , weight, u]] of Object.entries(components))
      metrics[title + " · " + weight + "%"] = fmt(rates[key]) + " " + u;
  } else {
    value = detail.rate;
    unit = {
      network: "Mbps",
      gaming: "FPS",
      multi: "Mops/s",
      ai: "images/s",
      web: "updates/s",
      compression: "MB/s",
    }[id];
    if (id === "stability") {
      const windows = detail.samples;
      value = (100 * Math.min(...windows)) / Math.max(...windows);
      if (!Number.isFinite(value))
        throw Error("No complete stability intervals.");
      unit = "% stability";
    }
    Object.assign(metrics, detail.metrics);
  }
  const graphics = parts.gaming || parts.stability;
  const config = graphics
    ? { width, minutes, backend: graphics.backend }
    : { backend: detail?.backend };
  return {
    workload: id,
    revision: id === "network" ? "net-http-1" : revision,
    config,
    unit,
    value,
    metrics,
    rates,
    parts,
    duration_ms: Math.round(performance.now() - started),
    measured_at: new Date().toISOString(),
  };
}

export function renderRun(run, previous) {
  const fragment = document.createDocumentFragment();
  const add = (parent, tag, text, cls = "") => {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = text;
    parent.append(el);
    return el;
  };
  const score = add(fragment, "div", "", "score");
  add(score, "strong", fmt(run.value));
  score.append(" " + run.unit);
  if (previous) {
    const change = 100 * (run.value / previous.value - 1);
    add(
      fragment,
      "small",
      (change > 0 ? "+" : "") + fmt(change) + "% vs. previous matching run",
    );
  }
  const list = add(fragment, "dl", "", "lab-stats");
  for (const [label, value] of Object.entries(run.metrics)) {
    add(list, "dt", label);
    add(list, "dd", value);
  }
  if (run.workload === "network") {
    const chart = add(fragment, "div", "", "lab-plot ping-plot");
    const times = run.parts.network.samples;
    for (const t of times) {
      const bar = add(chart, "i", "");
      bar.style.height = Math.max(2, (100 * t) / Math.max(...times)) + "%";
      bar.title = fmt(t) + " ms";
    }
    add(
      fragment,
      "small",
      "Eight HTTP round trips · lower is better. Short transfers measure this route, not your plan’s maximum speed.",
    );
  }
  if (run.workload === "stability" || run.workload === "gaming") {
    const data = run.parts[run.workload].samples;
    const chart = add(fragment, "div", "", "lab-plot");
    const peak = data.reduce((a, b) => Math.max(a, b), 0);
    const size = Math.ceil(data.length / 90);
    for (let i = 0; i < data.length; i += size) {
      const part = data.slice(i, i + size);
      const avg = part.reduce((a, b) => a + b, 0) / part.length;
      const bar = add(chart, "i", "");
      bar.style.height = Math.max(1, (100 * avg) / peak) + "%";
      bar.title = fmt(avg);
    }
    add(
      fragment,
      "small",
      run.workload === "gaming"
        ? "Frame time (ms) over the run · lower is better"
        : "FPS over the run · higher is better",
    );
  }
  return fragment;
}
