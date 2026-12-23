import { initHistory } from "./history.mjs?v=net1";
import { rankedId } from "./ranked.mjs";
import { initReference } from "./reference.mjs";
import { tests, execute, renderRun, localRuns } from "./lab.mjs?v=net1";
import {
  points,
  unpack,
  composite,
  quality,
  suiteFor,
  SCORE_VERSION,
} from "./score.js";
import { scanDevice } from "./device.js";
import { initMotion } from "./motion.js?v=2623b24";
import { initPickers } from "./picker.js?v=1";
import { initAdvisor } from "./advisor.js";
import { workloads, median, fields, categories } from "./workloads.js";
import {
  initCommunity,
  offerPublication,
  offerLink,
  compareLocal,
  showAccount,
} from "./community.js?v=net1";

export const get = (id) => document.getElementById(id);
const results = [];
const addHistory = initHistory(get("history-chart"));
initReference();
const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 });
const fmt = (value) => number.format(value);
const form = get("run-form");
const runner = get("runner");

const confirmSelect = get("confirm-workload");
const passCount = 3;
let active, lastResult;
let current = "sb1";

const menu = document.querySelector(".menu");
function toggleMenu(open) {
  if (menu.getAttribute("aria-expanded") === String(open)) return;
  get("nav-links").classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
  menu
    .querySelector("use")
    .setAttribute("href", "./icons.svg#" + (open ? "X" : "Menu"));
}
menu.onclick = () => toggleMenu(menu.getAttribute("aria-expanded") !== "true");
document.addEventListener("click", (event) => {
  if (!menu.contains(event.target) && !event.target.closest("#tools summary"))
    toggleMenu(false);
  if (!event.target.closest("#tools summary")) get("tools").open = false;
});
document.querySelector('[href="#frametimes"]').onclick = () => {
  get("frametimes").open = true;
};
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") get("tools").open = false;
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    toggleMenu(false);
    menu.focus();
  }
});

function node(tag, text = "", className = "") {
  const child = document.createElement(tag);
  child.className = className;
  child.textContent = text;
  return child;
}
function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS(svg.namespaceURI, "use");
  svg.classList.add("icon");
  use.setAttribute("href", "./icons.svg#" + name);
  svg.append(use);
  return svg;
}
function setWorkload(id) {
  current = id;
  confirmSelect.value = id;
  const local = Object.hasOwn(tests, id);
  get("description").textContent = local ? tests[id][2] : workloads[id][3];
  get("graphics-options").hidden = !["gaming", "stability"].includes(id);
  get("duration-option").hidden = id !== "stability";
  get("conditions").textContent =
    (local
      ? "Local preview · Download JSON to keep results. "
      : "One warm-up and three passes per test. Results stay local until shared. ") +
    "Keep this tab visible. Testing may increase heat and battery use.";
  get("start").textContent =
    id === "network" ? "Start network test" : "Start benchmark";
  if (id === "network")
    get("conditions").textContent =
      "Results stay in this tab unless you save or export them. Keep this page visible and pause other downloads.";
  form.querySelector(".consent").hidden = local;
  if (local) {
    get("scan-with-run").checked = false;
    get("scan-note").hidden = true;
  }
}
for (const [id, [name, subtitle]] of Object.entries(tests)) {
  confirmSelect.add(new Option(name + " · " + subtitle, id));
  if (id === "sb2" || id === "sb2-ranked") continue;
  const b = node("button", "", "lab-option");
  if (id === "network") b.classList.add("network-option");
  const text = node("span");
  text.append(node("strong", name), node("small", subtitle));
  b.append(
    icon(
      {
        network: "Activity",
        gaming: "Gpu",
        stability: "Activity",
        multi: "Cpu",
        web: "Monitor",
        ai: "Layers",
        compression: "CodeXml",
      }[id],
    ),
    text,
    icon("CirclePlay"),
  );
  b.onclick = () => prepare(id);
  if (id === "network") get("lab-options").prepend(b);
  else get("lab-options").append(b);
}
confirmSelect.add(new Option("Full benchmark · SB1", "sb1"));
confirmSelect.add(new Option("Core benchmark · CPU + memory", "core1"));
for (const tab of document.querySelectorAll("[data-category]")) {
  const category = tab.dataset.category;
  const group = node("div", "", "group");
  const heading = node("h3", category);
  heading.prepend(
    icon({ CPU: "Cpu", GPU: "Gpu", Memory: "MemoryStick" }[category]),
  );
  group.append(heading);
  const options = node("optgroup");
  options.label = category;
  for (const [id, [type, title]] of Object.entries(workloads)) {
    if (category !== type) continue;
    options.append(new Option(title, id));
    const button = node("button", title, "workload-button");
    button.append(icon("CirclePlay"));
    button.onclick = () => prepare(id);
    group.append(button);
  }
  tab.onclick = () => prepare(options.firstElementChild.value);
  confirmSelect.append(options);
  get("catalog").append(group);
}
confirmSelect.onchange = () => setWorkload(confirmSelect.value);
get("scan-with-run").onchange = (event) => {
  get("scan-note").hidden = !event.target.checked;
};
function stage(name, heading) {
  for (const id of ["run-form", "running", "summary"])
    get(id).hidden = id !== name;
  get("dialog-heading").textContent = heading;
}
function prepare(id) {
  if (active) return;
  setWorkload(id);
  get("scan-with-run").checked = false;
  get("scan-note").hidden = true;
  stage("run-form", "Run benchmark");
  if (!runner.open) runner.showModal();
  confirmSelect.focus();
}
document
  .querySelectorAll("[data-start]")
  .forEach((b) => (b.onclick = () => prepare(b.dataset.start || "sb2")));
function stop() {
  if (!active) return;
  active.controller.abort();
  get("lab-stage").replaceChildren();

  clearTimeout(active.timeout);
  active.worker?.terminate();
  document.body.classList.remove("testing");
  get("progress-arc").removeAttribute("stroke-dasharray");
  updateDial(lastResult);
  active = undefined;
  document.dispatchEvent(new CustomEvent("measurement", { detail: false }));
}
function finish(message, sample) {
  stop();
  stage("summary", sample ? "Benchmark complete" : "Benchmark stopped");
  get("message").textContent = message;
  get("summary-detail").replaceChildren();
  get("see-results").hidden = !sample;
  get("compare-now").hidden = !sample;
  if (!sample) get("share-now").hidden = true;
  else
    get("compare-now").onclick = () => {
      runner.close();
      compareLocal(sample);
    };
  if (sample) get("summary-detail").append(score(sample), bars(sample));
  get("dialog-heading").tabIndex = -1;
  get("dialog-heading").focus();
}
get("close").onclick = () => {
  stop();
  runner.close();
};
runner.oncancel = stop;
runner.onclose = stop;
get("cancel").onclick = () =>
  finish("Canceled. Incomplete measurements were discarded.");
get("again").onclick = () => prepare(current);
get("see-results").onclick = () => {
  runner.close();
  location.hash = "results";
  get("results").scrollIntoView();
};
window.addEventListener("pagehide", stop);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && active)
    finish("The tab became hidden. Keep it visible during the next run.");
});

function updateDial(sample) {
  if (sample?.revision) {
    get("dial-value").textContent = new Intl.NumberFormat("en", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(sample.value);
    get("dial-caption").textContent = sample.unit;
    return;
  }
  get("dial-value").textContent = sample ? String(sample.points) : "Ready";
  get("dial-caption").textContent = !sample
    ? "SB2 preview"
    : sample.workload === "sb1"
      ? "SB1 points"
      : sample.workload === "core1"
        ? "Core points"
        : workloads[sample.workload][0] + " points";
}
function score(sample) {
  const label = node("div", "", "score");
  label.append(
    node("strong", String(sample.points)),
    sample.workload === "sb1"
      ? "SB1 points"
      : sample.workload === "core1"
        ? "Core points"
        : "points",
  );
  return label;
}
function bars(sample) {
  const chart = node("div", "", "bars");
  const full = suiteFor(sample.workload);
  const items = full
    ? unpack(sample.passes, sample.workload)
    : sample.passes.map((median, i) => ({
        workload: sample.workload,
        median,
        i,
      }));
  const values = items.map((r) =>
    full ? points(r.workload, r.median) : r.median,
  );
  if (full)
    chart.append(
      node(
        "small",
        (sample.points / 1000).toFixed(2) + "× the reference performance",
      ),
    );
  if (!full)
    chart.append(
      node("small", "Median · " + fmt(sample.median) + " " + sample.unit),
    );
  items.forEach((item, index) => {
    const row = node("div", "", "bar-row");
    const track = node("div", "", "bar-track");
    const fill = node("div", "", "bar-fill");
    fill.style.width = (100 * values[index]) / Math.max(...values) + "%";
    track.append(fill);
    row.append(
      node("span", full ? workloads[item.workload][0] : "Pass " + (index + 1)),
      track,
      node("span", full ? values[index] + " pts" : fmt(values[index])),
    );
    chart.append(row);
  });
  if (full) {
    const details = node("details");
    details.append(node("summary", "Raw measurements"));
    for (const r of items)
      details.append(
        node(
          "p",
          workloads[r.workload][1] +
            " · " +
            r.passes.map(fmt).join(" / ") +
            " " +
            workloads[r.workload][2],
        ),
      );
    chart.append(details);
  }
  return chart;
}
function record(id, batches, unavailable) {
  const [category, title, unit] = workloads[id];
  const values = batches.flatMap((batch) => batch.passes);
  const rate = suiteFor(id)
    ? composite(unpack(values, id), id)
    : median(values);
  const index = points(id, rate);
  if (!index || !Number.isFinite(quality(id, values)))
    return finish("Invalid timing. Close background apps and try again.");
  const sample = {
    workload: id,
    unit,
    median: rate,
    points: index,
    passes: values,
    duration_ms: batches.reduce((sum, b) => sum + b.duration_ms, 0),
    frame_times_ms: batches.flatMap((b) => b.frames),
    measured_at: new Date().toISOString(),
  };
  const previous = results.findLast((s) => s.workload === id);
  results.push(sample);
  if (suiteFor(id))
    addHistory({
      workload: id,
      revision: SCORE_VERSION,
      unit: "points",
      value: index,
      measured_at: sample.measured_at,
    });
  lastResult = sample;
  document.dispatchEvent(new Event("result-added"));
  const variation = quality(id, values);
  get("share-now").hidden = variation > 0.2;
  get("share-now").onclick = () => {
    runner.close();
    offerPublication(sample);
  };
  get("count").hidden = false;
  get("count").textContent = results.length + localRuns.length;
  get("empty-results").hidden = true;
  get("export").disabled = false;
  const card = node("article", "", "result");
  const details = node("div");
  const controls = node("div", "", "actions");
  details.append(
    node("h3", category + " · " + title),
    score(sample),
    node(
      "small",
      "Run " +
        results.length +
        " · " +
        fmt(variation * 100) +
        "% " +
        (suiteFor(id) ? "max " : "") +
        "spread",
    ),
  );
  if (previous) {
    const delta = (sample.median / previous.median - 1) * 100;
    details.append(
      node(
        "small",
        " · " + (delta >= 0 ? "+" : "") + fmt(delta) + "% vs. previous run",
      ),
    );
  }
  for (const [name, action] of [
    ["Repeat", () => prepare(id)],
    ["Compare", () => compareLocal(sample)],
    ["Share link", () => offerLink(sample)],
    ["Publish result", () => offerPublication(sample)],
  ]) {
    if (name === "Publish result" && variation > 0.2) continue;
    const button = node("button", name, "text-action");
    button.onclick = action;
    controls.append(button);
  }
  const warning =
    variation > 0.2
      ? "Spread exceeds 20%. Repeat for leaderboard eligibility."
      : "";
  if (warning) details.append(node("p", warning));
  details.append(controls);
  card.append(details, bars(sample));
  get("records").prepend(card);
  finish(
    [
      unavailable ||
        title +
          " · " +
          fmt(variation * 100) +
          "% " +
          (suiteFor(id) ? "max " : "") +
          "spread",
      warning,
    ]
      .filter(Boolean)
      .join(" "),
    sample,
  );
}
function measure(run, id, offset, total) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./bench-worker.js", import.meta.url));
    run.worker = worker;
    const end = (error, batch) => {
      if (active !== run || run.worker !== worker) return;
      clearTimeout(run.timeout);
      worker.terminate();
      run.worker = null;
      if (error) reject(Error(error));
      else resolve(batch);
    };
    const update = (pass) => {
      if (current === "sb2-ranked") return;
      if (current === "sb2") {
        const pct = 20 + Math.round((pass / 3) * 20);
        get("run-value").textContent = pct + "%";
        get("run-label").textContent = "Memory";
        get("status").textContent = "Memory copy · " + pct + "%";
        get("run-arc").setAttribute("stroke-dasharray", pct + " 100");
        runner.querySelector("progress").value = pct;
        return;
      }
      const count = offset + pass;
      const percent = Math.round((count / total) * 100);
      const progress = runner.querySelector("progress");
      progress.max = total;
      progress.value = count;
      get("status").textContent =
        workloads[id][1] +
        " · " +
        (pass ? "Pass " + pass + " of 3" : "Warming up…");
      get("run-value").textContent = percent + "%";
      get("run-label").textContent = workloads[id][0];
      get("run-arc").setAttribute("stroke-dasharray", percent + " 100");
      get("dial-value").textContent = percent + "%";
      get("dial-caption").textContent = workloads[id][0];
      get("progress-arc").setAttribute("stroke-dasharray", percent + " 100");
    };
    update(0);
    run.timeout = setTimeout(
      () => end("The workload reached its 90-second limit."),
      90000,
    );
    worker.onmessage = ({ data }) => {
      if (active !== run || run.worker !== worker) return;
      if (data.error || data.result) end(data.error, data.result);
      else update(data.progress);
    };
    worker.onerror = () =>
      end("This browser could not run the selected workload.");
    worker.postMessage({ id, passes: passCount });
  });
}
async function localTest(run, id) {
  const custom = id === "gaming" || id === "stability";
  const settings = {
    width: custom ? Number(get("lab-size").value) : 640,
    backend: custom ? get("lab-api").value : "webgl2",
    minutes: id === "stability" ? Number(get("lab-duration").value) : 0,
  };
  await new Promise((resolve) => setTimeout(resolve, 30));
  if (active !== run) return;
  const sample = await execute(id, {
    ...settings,
    signal: run.controller.signal,
    stage: get("lab-stage"),
    memory: () => measure(run, "mem-copy-v1", 3, 15),
    progress(fraction, status) {
      if (active !== run) return;
      const pct = Math.round(fraction * 100);
      get("status").textContent = status + " · " + pct + "%";
      get("run-label").textContent = tests[id][0];
      get("run-value").textContent = pct + "%";
      get("run-arc").setAttribute("stroke-dasharray", pct + " 100");
      const bar = runner.querySelector("progress");
      bar.max = 100;
      bar.value = pct;
    },
  });
  if (active !== run) return;
  const prev = localRuns.findLast(
    (r) =>
      r.workload === id &&
      JSON.stringify(r.config) === JSON.stringify(sample.config),
  );
  localRuns.push(sample);
  addHistory(sample);
  lastResult = sample;
  const ranked = id === "sb2-ranked";
  const eligible = ranked && sample.spread <= 0.2;
  finish(
    ranked
      ? eligible
        ? "SB2 Ranked · Eligible to publish"
        : "SB2 Ranked · Spread exceeds 20%. Close background apps and repeat to publish."
      : tests[id][0] + " · Local preview",
  );
  get("dialog-heading").textContent = "Benchmark complete";
  get("see-results").hidden = false;
  get("summary-detail").append(renderRun(sample, prev));
  const card = node("article", "", "result");
  const left = node("div");
  const repeat = node("button", "Repeat", "text-action");
  repeat.onclick = () => {
    if (custom) {
      get("lab-size").value = settings.width;
      get("lab-api").value = settings.backend;
      if (settings.minutes) get("lab-duration").value = settings.minutes;
    }
    prepare(id);
  };
  left.append(
    node("h3", tests[id][0]),
    node(
      "small",
      "Local preview · " + new Date(sample.measured_at).toLocaleTimeString(),
    ),
    node("br"),
    repeat,
  );
  if (ranked) {
    const entry = {
      workload: rankedId,
      median: sample.value,
      passes: sample.passes,
      duration_ms: sample.duration_ms,
    };
    document.dispatchEvent(new CustomEvent("ranked-result", { detail: entry }));
    const controls = node("div", "", "actions");
    for (const [label, button, fn] of [
      ["Compare", "compare-now", compareLocal],
      ["Publish result", "share-now", offerPublication],
    ]) {
      if (button === "share-now" && !eligible) continue;
      const action = () => {
        runner.close();
        fn(entry);
      };
      get(button).hidden = false;
      get(button).onclick = action;
      const link = node("button", label, "text-action");
      link.onclick = action;
      controls.append(link);
    }
    left.append(controls);
  }
  const right = node("div");
  right.append(renderRun(sample, prev));
  card.append(left, right);
  get("records").prepend(card);
  get("count").hidden = false;
  get("count").textContent = results.length + localRuns.length;
  get("empty-results").hidden = true;
  get("export").disabled = false;
}
form.onsubmit = async (event) => {
  event.preventDefault();
  if (active || document.hidden) return;
  const run = (active = { controller: new AbortController() });
  const id = current;
  const plan = suiteFor(id) || [id];
  stage("running", tests[id]?.[0] || workloads[id][1]);
  get("run-value").textContent = "0%";
  get("run-label").textContent = "Starting";
  get("run-arc").setAttribute("stroke-dasharray", "0 100");
  get("status").textContent = "Preparing…";
  runner.querySelector("progress").value = 0;
  get("cancel").focus();
  document.body.classList.add("testing");
  document.dispatchEvent(new CustomEvent("measurement", { detail: true }));
  const batches = [];
  try {
    if (Object.hasOwn(tests, id)) return await localTest(run, id);
    if (get("scan-with-run").checked) {
      const data = await scanDevice();
      if (active !== run) return;
      applyScan(data);
    }
    for (const task of plan) {
      const batch = await measure(
        run,
        task,
        batches.length * passCount,
        plan.length * passCount,
      );
      if (active !== run) return;
      batches.push(batch);
    }
    record(id, batches);
  } catch (error) {
    if (active !== run) return;
    // Keep finished components if the GPU is unsupported. Never substitute a
    // synthetic GPU score or mix partial results with complete SB1 runs.
    if (id === "sb1" && batches.length === 2) {
      const message =
        "WebGL 2 couldn’t finish. This Core score covers CPU and memory only. Compare it with other Core results.";
      record("core1", batches, message);
      get("dialog-heading").textContent = "Core benchmark complete";
    } else
      finish(error.message || "The test stopped. Try an individual workload.");
  }
};
function download(filename, data) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const link = node("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
get("export").onclick = () =>
  download("superbench-results.json", {
    schema_version: 2,
    scoring: SCORE_VERSION,
    edition: "github-pages",
    results,
    local_previews: localRuns,
  });

const inputs = {};
function setField(key, value, source) {
  const { input, note } = inputs[key];
  input.value = String(value || "").slice(0, 90);
  note.textContent = input.value ? source : "Unavailable";
}
for (const [key, name] of Object.entries(fields)) {
  const label = node("label", name);
  const input = node("input");
  input.maxLength = 90;
  input.placeholder = "Unknown";
  const note = node("small", "Unavailable");
  input.oninput = () => {
    note.textContent = input.value ? "User-entered" : "Unavailable";
  };
  inputs[key] = { input, note };
  label.append(input, note);
  get("specs").append(label);
}
function report() {
  return Object.fromEntries(
    Object.entries(inputs)
      .filter(([, v]) => v.input.value.trim())
      .map(([key, v]) => [
        key,
        { value: v.input.value.trim(), source: v.note.textContent },
      ]),
  );
}
const deviceClass = get("device-class");
deviceClass.add(new Option("Choose device class", ""));
for (const category of categories)
  deviceClass.add(new Option(category, category));
deviceClass.onchange = () => {
  get("class-source").textContent = deviceClass.value
    ? "User-entered"
    : "Select your device";
};
function applyScan({ specs, category }) {
  for (const key of Object.keys(inputs)) {
    if (inputs[key].note.textContent !== "User-entered")
      setField(key, specs[key]?.value, specs[key]?.source);
  }
  if (get("class-source").textContent !== "User-entered") {
    deviceClass.value = category || "";
    get("class-source").textContent = category
      ? "Estimated · confirm before sharing"
      : "Select your device";
  }
  refreshAdvisor();
}
document
  .querySelectorAll("[data-scan]")
  .forEach((b) => (b.onclick = () => get("scan-dialog").showModal()));
get("scan-close").onclick = () => get("scan-dialog").close();
get("manual").onclick = () => {
  get("scan-dialog").close();
  get("device").scrollIntoView();
};
get("allow-scan").onclick = async () => {
  const button = get("allow-scan"),
    scan = get("scan-dialog");
  button.disabled = true;
  button.textContent = "Scanning…";
  document.dispatchEvent(new CustomEvent("measurement", { detail: true }));
  try {
    const data = await scanDevice();
    if (!scan.open) return;
    applyScan(data);
    scan.close();
    get("device").scrollIntoView();
  } finally {
    if (!active)
      document.dispatchEvent(new CustomEvent("measurement", { detail: false }));
    button.disabled = false;
    button.textContent = "Allow local scan";
  }
};
get("save-device").onclick = () =>
  download("superbench-device-report.json", {
    schema_version: 1,
    category: deviceClass.value,
    fields: report(),
  });
get("clear-device").onclick = () => {
  deviceClass.value = "";
  deviceClass.onchange();
  for (const key of Object.keys(fields)) setField(key, "");
  refreshAdvisor();
};
const pixel = get("pixel");
const colors = ["#000", "#fff", "#f00", "#0f0", "#00f", "#808080"];
let color = 0;
get("pixel-test").onclick = () => {
  color = 0;
  pixel.style.background = colors[color];
  pixel.showModal();
};
get("next-color").onclick = () => {
  color = (color + 1) % colors.length;
  pixel.style.background = colors[color];
};
get("exit-color").onclick = () => pixel.close();
pixel.onclick = (event) => {
  if (event.target === pixel)
    pixel.firstElementChild.hidden = !pixel.firstElementChild.hidden;
};
pixel.onclose = () => {
  pixel.firstElementChild.hidden = false;
};
const refreshPlan = initAdvisor(report, inputs, download);
const refreshPickers = initPickers(inputs);
function refreshAdvisor() {
  refreshPlan();
  refreshPickers();
}
get("specs").addEventListener("input", refreshAdvisor);
get("account").onclick = showAccount;
initCommunity(report, () => active !== undefined, results, prepare);

initMotion();
