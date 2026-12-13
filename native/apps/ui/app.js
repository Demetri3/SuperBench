const get = (id) => document.getElementById(id);
const modal = get("modal"),
  body = get("body"),
  select = get("workload"),
  category = get("category");
const android = !!window.SuperBenchAndroid;
const windows = !!window.chrome?.webview;
const draft = {},
  runs = [];
let active = null,
  scanning = false,
  scanTimer;
function el(tag, label = "", style = "") {
  const item = document.createElement(tag);
  item.textContent = label;
  item.className = style;
  return item;
}
function button(label, fn, style = "primary full") {
  const item = el("button", label, style);
  item.onclick = fn;
  return item;
}
function open(title) {
  get("heading").textContent = title;
  body.replaceChildren();
  if (!modal.open) modal.showModal();
}
function stop() {
  if (!active) return;
  clearTimeout(active.timer);
  active.worker.terminate();
  URL.revokeObjectURL(active.url);
  active = null;
  document.body.classList.remove("measuring");
}
function closePanel() {
  stop();
  modal.close();
}
get("close").onclick = closePanel;
modal.oncancel = stop;
function notice(title, message) {
  stop();
  open(title);
  body.append(el("p", message), button("Done", closePanel));
}
function page(name) {
  if (active) return;
  document
    .querySelectorAll("main>section")
    .forEach((s) => (s.hidden = s.id !== name));
  document
    .querySelectorAll("[data-page]")
    .forEach((b) =>
      b.setAttribute(
        "aria-current",
        b.dataset.page === name ? "page" : "false",
      ),
    );
  window.scrollTo(0, 0);
}
document
  .querySelectorAll("[data-page]")
  .forEach((b) => (b.onclick = () => page(b.dataset.page)));
page("home");
get("platform").textContent = android
  ? "Android · local"
  : windows
    ? "Windows · local"
    : "Local session";
for (const name of categories) category.add(new Option(name, name));
category.value = android ? "Smartphone" : "Desktop PC";
function send(command) {
  if (android) window.SuperBenchAndroid.send(command);
  else if (windows) window.chrome.webview.postMessage(command);
  else
    notice(
      "App required",
      "Open the installed SuperBench app for device and account access.",
    );
}
get("account").onclick = () => send("account");
get("rankings").onclick = () => send("rankings");
function fill(key, value, source) {
  const d = draft[key];
  d.input.value = String(value || "")
    .trim()
    .slice(0, 90);
  d.source = d.input.value ? source : "Unavailable";
  d.note.textContent = d.source;
}
for (const [key, name] of Object.entries(fields)) {
  const label = el("label", name),
    input = el("input"),
    note = el("small", "Unavailable");
  input.placeholder = "Unknown";
  input.maxLength = 90;
  input.autocomplete = "off";
  input.spellcheck = false;
  draft[key] = { input, note, source: "Unavailable" };
  input.oninput = () =>
    (note.textContent = draft[key].source =
      input.value.trim() ? "User-entered" : "Unavailable");
  label.append(input, note);
  get("specs").append(label);
}
function snapshot() {
  const specs = {};
  for (const [key, d] of Object.entries(draft)) {
    const value = d.input.value.trim();
    if (value) specs[key] = { value, source: d.source };
  }
  return { specs, category: category.value };
}
function allowScan() {
  open("Scan this device?");
  body.append(
    el(
      "p",
      "Read the model, OS, processor and available threads, usable RAM, graphics adapter and driver where available, display mode and WebView version to describe this setup.",
    ),
    el(
      "p",
      "This stays in memory. No identifiers or files are needed. OS limits may hide or round values. You can edit or remove fields before sharing. Existing manual entries are kept.",
    ),
    button("Allow local scan", () => {
      closePanel();
      page("device");
      scanning = true;
      get("scan").disabled = true;
      get("scan-status").textContent = "Reading available hardware…";
      scanTimer = setTimeout(
        () =>
          finishScan(
            {},
            "The scan timed out. You can enter your details manually.",
          ),
        12000,
      );
      send("scan");
    }),
    button(
      "Enter manually",
      () => {
        closePanel();
        page("device");
      },
      "outline full",
    ),
  );
}
function finishScan(values, error) {
  if (!scanning) return;
  clearTimeout(scanTimer);
  scanning = false;
  get("scan").disabled = false;
  if (!error) {
    const browserInfo = {};
    const engine = navigator.userAgent.match(/(?:Edg|Chrome)\/[\d.]+/);
    if (engine)
      browserInfo.browser =
        (android ? "Android WebView " : "WebView2 ") + engine[0];
    if (!values.gpu) {
      try {
        const gl = document.createElement("canvas").getContext("webgl2");
        const ext = gl?.getExtension("WEBGL_debug_renderer_info");
        if (ext) browserInfo.gpu = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
        gl?.getExtension("WEBGL_lose_context")?.loseContext();
      } catch {}
    }
    for (const key of Object.keys(fields)) {
      if (draft[key].source === "User-entered") continue;
      const text = String(values[key] || browserInfo[key] || "")
        .replace(/ @ .*/, "")
        .replace(/[<>@\x00-\x1f]/g, " ");
      fill(key, text, values[key] ? "Native-reported" : "Browser-reported");
    }
    get("quick-scan").querySelector("span").textContent = "View my device";
    get("quick-scan").onclick = () => page("device");
  }
  get("scan-status").textContent =
    error ||
    "Scan complete. Memory reflects what the OS can use. Check the device class before benchmarking.";
}
get("scan").onclick = get("quick-scan").onclick = allowScan;
get("clear").onclick = () => {
  clearTimeout(scanTimer);
  scanning = false;
  get("scan").disabled = false;
  for (const key of Object.keys(draft)) fill(key, "");
  get("scan-status").textContent =
    "Cleared. Existing run snapshots are separate.";
  get("quick-scan").querySelector("span").textContent = "Scan my device";
  get("quick-scan").onclick = allowScan;
};
function receive(data) {
  if (data.type === "scan") finishScan(data.values || {}, data.error);
  else if (data.type === "error") notice("Unable to continue", data.message);
  else if (data.type === "pause") interrupt();
  else if (data.type === "back") {
    if (modal.open) closePanel();
    else page("home");
  }
}
if (windows)
  window.chrome.webview.addEventListener("message", (e) => receive(e.data));
window.receiveSuperBench = receive;
function choose(type) {
  select.replaceChildren();
  for (const [id, [group, name]] of Object.entries(workloads))
    if (group === type) select.add(new Option(name, id));
  document
    .querySelectorAll("[data-type]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(type === b.dataset.type)),
    );
  select.onchange();
}
select.onchange = () => {
  get("info").textContent = workloads[select.value][3];
  get("units").textContent = workloads[select.value][2];
};
document
  .querySelectorAll("[data-type]")
  .forEach((b) => (b.onclick = () => choose(b.dataset.type)));
choose("CPU");
get("run").onclick = () => {
  const id = select.value;
  open(workloads[id][1]);
  body.append(
    el("p", workloads[id][3]),
    el(
      "p",
      "One warm-up and three passes. Most tests finish in seconds. We stop after 90 seconds or when you leave the app. This can generate heat and drain the battery.",
    ),
    el(
      "p",
      "Runs locally using the same WebView workloads as the site. No scan or upload required.",
    ),
    button("Start local test", () => start(id)),
    button("Cancel", closePanel, "outline full"),
  );
};
function start(id) {
  if (active || document.hidden || scanning) {
    notice(
      "Test unavailable",
      "Wait for any scan to finish and keep the app visible.",
    );
    return;
  }
  const config = snapshot();
  const progress = el("progress");
  progress.max = 3;
  progress.value = 0;
  const status = el("p", "Warming up…");
  status.setAttribute("role", "status");
  body.replaceChildren(
    progress,
    status,
    button("Cancel test", closePanel, "outline full"),
  );
  const url = URL.createObjectURL(
    new Blob([workerSource], { type: "text/javascript" }),
  );
  let worker;
  try {
    worker = new Worker(url);
  } catch {
    URL.revokeObjectURL(url);
    notice(
      "Unavailable",
      "This WebView cannot create a worker. Check for updates.",
    );
    return;
  }
  document.body.classList.add("measuring");
  active = {
    url,
    worker,
    timer: setTimeout(
      () => notice("Timed out", "The 90-second limit was reached."),
      90000,
    ),
  };
  worker.onerror = () => {
    if (active?.worker === worker)
      notice(
        "Test unavailable",
        "Check WebView support or choose a different test.",
      );
  };
  worker.onmessage = ({ data }) => {
    if (active?.worker !== worker) return;
    if (data.error) {
      notice("Test unavailable", data.error);
      return;
    }
    if (data.progress) {
      progress.value = data.progress;
      status.textContent = "Pass " + data.progress + " of 3 complete";
      return;
    }
    if (data.result) {
      const { passes, duration_ms } = data.result;
      stop();
      if (
        duration_ms <= 0 ||
        duration_ms > 90000 ||
        passes.length !== 3 ||
        passes.some((v) => !Number.isFinite(v) || v <= 0)
      ) {
        notice(
          "Run discarded",
          "The timing data was invalid. Please repeat the run.",
        );
        return;
      }
      runs.unshift({ ...config, workload: id, passes, duration_ms });
      drawRuns();
      closePanel();
      page("results");
    }
  };
  worker.postMessage({ id, passes: 3 });
}
function interrupt() {
  if (active)
    notice(
      "Test interrupted",
      "Incomplete passes were discarded. Keep the app visible throughout the run.",
    );
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) interrupt();
});
window.addEventListener("pagehide", stop);
const fmt = (v) => v.toLocaleString(undefined, { maximumFractionDigits: 2 });
function drawRuns() {
  get("runs").replaceChildren();
  get("empty").hidden = !!runs.length;
  get("erase").disabled = !runs.length;
  runs.forEach((run, i) => {
    const { workload, passes } = run,
      [type, name, unit] = workloads[workload],
      score = median(passes);
    const card = el("article", "", "panel");
    card.append(
      el("div", type + " · " + run.category + " · Median", "tag"),
      el("h3", name),
      el("div", fmt(score) + " " + unit, "score"),
    );
    passes.forEach((value, index) => {
      const row = el("div", "", "pass"),
        bar = el("div", "", "bar");
      bar.style.width = (100 * value) / Math.max(...passes) + "%";
      row.append(
        el("span", "Pass " + (index + 1)),
        bar,
        el("span", fmt(value)),
      );
      card.append(row);
    });
    const prev = runs
      .slice(i + 1)
      .find((r) => r.workload === workload && r.category === run.category);
    const delta = prev ? 100 * (score / median(prev.passes) - 1) : 0;
    card.append(
      el(
        "p",
        fmt(spread(passes) * 100) +
          "% spread" +
          (prev
            ? " · " + (delta > 0 ? "+" : "") + fmt(delta) + "% vs. previous"
            : ""),
      ),
    );
    if (spread(passes) <= 0.2)
      card.append(button("Review for rankings", () => transfer(run)));
    else
      card.append(
        el(
          "p",
          "Spread exceeds 20%. Repeat under steadier conditions to qualify.",
        ),
      );
    card.append(
      button(
        "Run again",
        () => {
          choose(type);
          select.value = workload;
          select.onchange();
          get("run").click();
        },
        "outline full",
      ),
    );
    get("runs").append(card);
  });
}
get("erase").onclick = () => {
  runs.length = 0;
  drawRuns();
};
drawRuns();
get("save").onclick = () => transfer({ kind: "device", ...snapshot() });
function transfer(item) {
  const privateOnly = item.kind === "device";
  if (privateOnly && !Object.keys(item.specs).length) {
    notice("Empty profile", "Scan your device or enter a detail first.");
    return;
  }
  open(privateOnly ? "Private device" : "Review score");
  body.append(
    el(
      "p",
      privateOnly
        ? "Select details to save privately on your account."
        : "Choose any details from the run snapshot to include with this score. Rankings are public.",
    ),
    el(
      "p",
      "Continue in your system browser to sign in and confirm. The selection travels in a URL fragment which may remain in browser history. Never include personal information.",
    ),
  );
  const group = el("label", "Device class"),
    cat = el("select");
  for (const name of categories) cat.add(new Option(name, name));
  cat.value = item.category;
  group.append(cat);
  body.append(group);
  const choices = [];
  for (const [key, value] of Object.entries(item.specs)) {
    const line = el(
        "label",
        fields[key] + " · " + value.value + " (" + value.source + ")",
        "check",
      ),
      box = el("input");
    box.type = "checkbox";
    line.prepend(box);
    body.append(line);
    choices.push({ box, key, value });
  }
  const preview = el("pre"),
    details = el("details"),
    approval = el(
      "label",
      "I approve transferring this selection to SuperBench Community for review.",
      "check",
    ),
    check = el("input");
  details.open = true;
  details.append(el("summary", "Exact selection"), preview);
  check.type = "checkbox";
  approval.prepend(check);
  const next = button("Continue in browser", () => {
    if (!check.checked || next.disabled) return;
    if (
      Object.values(data().specs).some((field) =>
        /[<>@\x00-\x1f]/.test(field.value),
      )
    ) {
      notice(
        "Check hardware details",
        "Remove angle brackets, @ signs and control characters, or omit those fields.",
      );
      return;
    }
    const payload = encodeURIComponent(JSON.stringify(data()));
    if (payload.length > 1850) {
      notice(
        "Selection too large",
        "Choose fewer optional fields or shorten the entries.",
      );
      return;
    }
    closePanel();
    send("review=" + payload);
  });
  const data = () => ({
    ...item,
    category: cat.value,
    specs: Object.fromEntries(
      choices.filter((c) => c.box.checked).map((c) => [c.key, c.value]),
    ),
  });
  const update = () => {
    preview.textContent = JSON.stringify(data(), null, 2);
    check.checked = false;
    next.disabled = true;
    check.disabled = privateOnly && !choices.some((c) => c.box.checked);
  };
  for (const c of choices) c.box.onchange = update;
  cat.onchange = update;
  check.onchange = () => (next.disabled = !check.checked);
  body.append(details, approval, next);
  update();
}
