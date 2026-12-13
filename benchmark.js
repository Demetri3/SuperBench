const workloads = {
  "cpu-int-v1": ["CPU integer", "Mops/s"],
  "cpu-wasm-v1": ["CPU WebAssembly", "Mops/s"],
  "mem-copy-v1": ["Memory copy", "GB/s"],
  "gpu-webgl-v1": ["WebGL 2 rendering", "FPS"],
  "gpu-webgpu-v1": ["WebGPU compute", "Mops/s"],
};

const get = (id) => document.getElementById(id);
const form = get("run-form");
const select = get("workload");
const consent = get("consent");
const status = get("status");
const cancel = get("cancel");
const start = get("start");
const progressLabel = document.querySelector(".progress");
const progress = progressLabel.querySelector("progress");
const results = [];
const passCount = 3;
let active;

function finish(message) {
  if (active) {
    clearTimeout(active.timeout);
    active.worker.terminate();
    active = undefined;
  }
  start.disabled = false;
  cancel.disabled = true;
  select.disabled = false;
  consent.checked = false;
  progressLabel.hidden = true;
  status.textContent = message;
}

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 });

function record(id, result) {
  const [name, unit] = workloads[id];
  const sorted = [...result.passes].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const sample = {
    workload: id,
    unit,
    median,
    passes: result.passes,
    duration_ms: result.duration_ms,
    frame_times_ms: result.frames,
    measured_at: new Date().toISOString(),
  };
  results.push(sample);
  const row = document.createElement("div");
  row.className = "result";
  const score = document.createElement("strong");
  score.textContent = name + " · " + number.format(median) + " " + unit;
  const passes = document.createElement("span");
  passes.textContent = "Passes " + result.passes.map((value) => number.format(value)).join(" / ");
  row.append(score, passes);
  get("results").prepend(row);
  get("empty-results").hidden = true;
  get("export").disabled = false;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (active || !consent.checked || document.hidden) return;
  const id = select.value;
  let worker;
  try {
    worker = new Worker(new URL("./bench-worker.js", import.meta.url));
  } catch {
    finish("This browser could not start the benchmark worker.");
    return;
  }
  active = {
    worker,
    timeout: setTimeout(() => finish("The benchmark reached its 90-second time limit."), 90000),
  };
  start.disabled = true;
  cancel.disabled = false;
  select.disabled = true;
  progress.value = 0;
  progressLabel.hidden = false;
  status.textContent = "Warming up…";
  worker.onmessage = ({ data }) => {
    if (active?.worker !== worker) return;
    if (data.error) finish(data.error);
    else if (data.result) {
      record(id, data.result);
      finish("Benchmark complete. Download the results to keep a copy.");
    } else {
      progress.value = data.progress;
      status.textContent = "Pass " + data.progress + " of " + passCount + " complete.";
    }
  };
  worker.onerror = () => {
    if (active?.worker === worker) finish("This browser could not complete the benchmark.");
  };
  worker.postMessage({ id, passes: passCount });
});

cancel.addEventListener("click", () => finish("Benchmark canceled."));
document.addEventListener("visibilitychange", () => {
  if (document.hidden && active) finish("Benchmark stopped when this tab became hidden.");
});
window.addEventListener("pagehide", () => {
  if (active) finish("Benchmark stopped.");
});
get("export").addEventListener("click", () => {
  const payload = { schema_version: 1, edition: "github-pages", results };
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "superbench-results.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
