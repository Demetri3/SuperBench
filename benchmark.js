import { initMotion } from "./motion.js";
import { initAdvisor } from "./advisor.js";
import { workloads, median, fields, spread } from "./workloads.js";
import {
  initCommunity,
  offerPublication,
  compareLocal,
  showAccount,
} from "./community.js";

export const get = (id) => document.getElementById(id);
const results = [];
const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 });
const fmt = (value) => number.format(value);
const form = get("run-form");
const runner = get("runner");
const select = get("workload");
const confirmSelect = get("confirm-workload");
const passCount = 3;
let active;
let current = "cpu-int-v1";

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
  if (!menu.contains(event.target)) toggleMenu(false);
});
document.addEventListener("keydown", (event) => {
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
  const [category, , unit, description] = workloads[id];
  current = id;
  get("unit").textContent = unit;
  select.replaceChildren();
  for (const [key, [group, title]] of Object.entries(workloads)) {
    if (group === category) select.add(new Option(title, key));
  }
  select.value = id;
  confirmSelect.value = id;
  document
    .querySelectorAll("[data-category]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.category === category)),
    );
  get("description").textContent = description;
  get("setup").hidden = false;
  get("outcome").hidden = true;
  get("state").textContent = "Ready";
  get("console-heading").lastChild.textContent = "Benchmark setup";
  get("consent").checked = false;
  get("start").disabled = true;
}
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
  tab.onclick = () => setWorkload(options.firstElementChild.value);
  confirmSelect.append(options);
  get("catalog").append(group);
}
setWorkload(current);
select.onchange = () => setWorkload(select.value);
confirmSelect.onchange = () => setWorkload(confirmSelect.value);
get("change").onclick = () => {
  setWorkload(current);
  select.focus();
};
get("consent").onchange = () => {
  get("start").disabled = !get("consent").checked;
};
function stage(name, heading) {
  for (const id of ["run-form", "running", "summary"])
    get(id).hidden = id !== name;
  get("dialog-heading").textContent = heading;
}
function prepare(id) {
  if (active) return;
  setWorkload(id);
  stage("run-form", "Run benchmark");
  if (!runner.open) runner.showModal();
  confirmSelect.focus();
}
document
  .querySelectorAll("[data-start]")
  .forEach((b) => (b.onclick = () => prepare(current)));
function stop() {
  if (!active) return;
  clearTimeout(active.timeout);
  active.worker.terminate();
  active = undefined;
  document.dispatchEvent(new CustomEvent("measurement", { detail: false }));
}
function finish(message, sample) {
  stop();
  stage("summary", sample ? "Benchmark complete" : "Benchmark stopped");
  get("message").textContent = message;
  get("summary-detail").replaceChildren();
  get("see-results").hidden = !sample;
  if (!sample) get("share-now").hidden = true;
  if (sample) get("summary-detail").append(score(sample), bars(sample));
  get("again").focus();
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

function score(sample) {
  const label = node("div", "", "score");
  label.append(node("strong", fmt(sample.median)), sample.unit);
  return label;
}
function bars(sample) {
  const chart = node("div", "", "bars");
  sample.passes.forEach((value, index) => {
    const row = node("div", "", "bar-row");
    const track = node("div", "", "bar-track");
    const fill = node("div", "", "bar-fill");
    fill.style.width = (100 * value) / Math.max(...sample.passes) + "%";
    track.append(fill);
    row.append(
      node("span", "Pass " + (index + 1)),
      track,
      node("span", fmt(value)),
    );
    chart.append(row);
  });
  return chart;
}
function record(id, result) {
  const [category, title, unit] = workloads[id];
  const values = result.passes;
  const sample = {
    workload: id,
    unit,
    median: median(values),
    passes: values,
    duration_ms: result.duration_ms,
    frame_times_ms: result.frames,
    measured_at: new Date().toISOString(),
  };
  const previous = results.findLast((s) => s.workload === id);
  results.push(sample);
  document.dispatchEvent(new Event("result-added"));
  get("share-now").hidden = spread(values) > 0.2;
  get("share-now").onclick = () => {
    runner.close();
    offerPublication(sample);
  };
  get("setup").hidden = true;
  get("outcome").hidden = false;
  get("state").textContent = "Complete";
  get("console-heading").lastChild.textContent = "Latest result";
  get("latest-name").textContent = title + " · median";
  get("latest").textContent = fmt(sample.median);
  get("latest-unit").textContent = unit;
  get("latest-bars").replaceChildren(bars(sample));
  get("count").hidden = false;
  get("count").textContent = results.length;
  get("empty-results").hidden = true;
  get("export").disabled = false;
  const card = node("article", "", "result");
  const details = node("div");
  const controls = node("div", "", "actions");
  const quality = spread(values);
  details.append(
    node("h3", category + " · " + title),
    score(sample),
    node(
      "small",
      "Run " + results.length + " · " + fmt(quality * 100) + "% spread",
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
  const retry = node("button", "Repeat", "text-action");
  retry.onclick = () => prepare(id);
  const compare = node("button", "Compare", "text-action");
  compare.onclick = () => compareLocal(sample);
  controls.append(retry, compare);
  if (quality <= 0.2) {
    const publish = node("button", "Publish result", "text-action");
    publish.onclick = () => offerPublication(sample);
    controls.append(publish);
  } else
    details.append(
      node("p", "Spread exceeds 20%. Repeat for leaderboard eligibility."),
    );
  details.append(controls);
  card.append(details, bars(sample));
  get("records").prepend(card);
  finish(title + " · median across three passes", sample);
}
form.onsubmit = (event) => {
  event.preventDefault();
  if (active || !get("consent").checked || document.hidden) return;
  const id = current;
  stage("running", workloads[id][1]);
  const progress = runner.querySelector("progress");
  progress.value = 0;
  get("status").textContent = "Warming up…";
  get("cancel").focus();
  let worker;
  try {
    worker = new Worker(new URL("./bench-worker.js", import.meta.url));
  } catch {
    finish("This browser could not start the worker.");
    return;
  }
  document.dispatchEvent(new CustomEvent("measurement", { detail: true }));
  active = {
    worker,
    timeout: setTimeout(
      () => finish("The workload reached its 90-second limit."),
      90000,
    ),
  };
  worker.onmessage = ({ data }) => {
    if (active?.worker !== worker) return;
    if (data.error) finish(data.error);
    else if (data.result) record(id, data.result);
    else {
      progress.value = data.progress;
      get("status").textContent = "Pass " + data.progress + " of 3 complete.";
    }
  };
  worker.onerror = () => {
    if (active?.worker === worker)
      finish("The selected workload is unavailable in this browser.");
  };
  worker.postMessage({ id, passes: passCount });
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
    schema_version: 1,
    edition: "github-pages",
    results,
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
async function estimateRefresh() {
  const times = [];
  return new Promise((resolve) => {
    let frame;
    const done = () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      if (times.length < 5) return resolve(null);
      const ms = (times.at(-1) - times[0]) / (times.length - 1);
      resolve(ms > 0 ? Math.round(1000 / ms) + " Hz" : null);
    };
    const timer = setTimeout(done, 1200);
    const tick = (stamp) => {
      times.push(stamp);
      if (times.length === 18) done();
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  });
}
document
  .querySelectorAll("[data-scan]")
  .forEach((b) => (b.onclick = () => get("scan-dialog").showModal()));
get("manual").onclick = () => {
  get("scan-dialog").close();
  get("device").scrollIntoView();
};
get("allow-scan").onclick = async () => {
  const button = get("allow-scan");
  button.disabled = true;
  button.textContent = "Scanning…";
  const scan = get("scan-dialog");
  const detected = {};
  try {
    detected.threads = navigator.hardwareConcurrency;
    if (navigator.deviceMemory)
      detected.ram = "≈ " + navigator.deviceMemory + " GB";
    detected.display = screen.width + " × " + screen.height + " CSS px";
    detected.os =
      navigator.userAgentData?.platform ||
      navigator.userAgent.match(
        /Android|iPhone OS|iPad|Windows|Mac OS X|Linux/,
      )?.[0];
    detected.browser = navigator.userAgent
      .match(/(?:Edg|Firefox|Chrome|Version)\/[\d.]+/g)
      ?.at(-1);
    const gl = document.createElement("canvas").getContext("webgl2");
    if (gl) {
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      if (info) detected.gpu = gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {
    /* Some browsers restrict graphics inspection. */
  }
  detected.refresh = await estimateRefresh();
  button.disabled = false;
  button.textContent = "Allow local scan";
  if (!scan.open) return;
  for (const [key, value] of Object.entries(detected)) {
    if (value && inputs[key].note.textContent !== "User-entered")
      setField(
        key,
        value,
        ["ram", "refresh"].includes(key) ? "Estimated" : "Browser-reported",
      );
  }
  refreshAdvisor();
  scan.close();
  get("device").scrollIntoView();
};
get("save-device").onclick = () =>
  download("superbench-device-report.json", {
    schema_version: 1,
    fields: report(),
  });
get("clear-device").onclick = () => {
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
const refreshAdvisor = initAdvisor(report, inputs, download);
get("specs").addEventListener("input", refreshAdvisor);
get("account").onclick = showAccount;
initCommunity(report, () => active !== undefined, results);

initMotion();
