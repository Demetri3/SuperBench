// Only persist the numeric headline and enough context for a like-for-like comparison.
const labels = {
  sb2: "SB2",
  "sb2-ranked": "SB2 Ranked",
  sb1: "SB1",
  core1: "Core",
  network: "SB Network · Download",
  gaming: "SB Gaming",
  stability: "SB Stability",
  multi: "SB Multi-Core",
  web: "SB Web",
  ai: "SB AI",
  compression: "SB Compression",
};
const key = "superbench.history.v1";
const limit = 200;

export function historyPoint(run) {
  if (!run || !Object.hasOwn(labels, run.workload)) return null;
  const { workload, revision, unit, value, measured_at, config = {} } = run;
  if (
    typeof workload !== "string" ||
    ![unit, revision].every(
      (v) => typeof v === "string" && v.trim() && v.length <= 48,
    ) ||
    !Number.isFinite(value) ||
    value <= 0 ||
    typeof measured_at !== "string" ||
    !Number.isFinite(Date.parse(measured_at)) ||
    !config ||
    typeof config !== "object"
  )
    return null;
  const settings = {};
  if (config.backend !== undefined) {
    if (!["WebGPU", "WebGL 2", "WebAssembly"].includes(config.backend))
      return null;
    settings.backend = config.backend;
  }
  if (config.width !== undefined) {
    if (![640, 960, 1280].includes(config.width)) return null;
    settings.width = config.width;
  }
  if (config.minutes !== undefined) {
    if (![0, 5, 10, 20].includes(config.minutes)) return null;
    settings.minutes = config.minutes;
  }
  return {
    workload,
    revision,
    unit,
    value,
    config: settings,
    measured_at: new Date(measured_at).toISOString(),
  };
}

const group = (p) =>
  JSON.stringify([
    p.workload,
    p.revision,
    p.unit,
    p.config.backend,
    p.config.width,
    p.config.minutes,
  ]);
export function seriesFor(points, target, count = limit) {
  return points
    .filter((p) => group(p) === group(target))
    .sort((a, b) => Date.parse(a.measured_at) - Date.parse(b.measured_at))
    .slice(-count);
}

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "medium",
});
const labelFor = ({ workload, revision, config: c, unit }) =>
  [
    labels[workload],
    c.backend,
    c.width && c.width + " × " + (c.width * 9) / 16,
    c.minutes && c.minutes + " min",
    revision,
    unit,
  ]
    .filter(Boolean)
    .join(" · ");

const template = `
<style>
.sb-trend{border:1px solid #30313c;background:#131419;border-radius:18px;padding:clamp(15px,2vw,26px);margin:26px 0;color:var(--muted);font-size:14px;overflow-wrap:anywhere}
.sb-trend h3{color:var(--text);font-size:20px;letter-spacing:-.04em;margin:0}
.sb-trend .trend-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap;justify-content:space-between}
.sb-trend .trend-filter{display:flex;gap:8px;flex-wrap:wrap;flex:1 0 min(100%,370px);max-width:576px;min-width:0}
.sb-trend select{flex:1 1 190px;min-width:0;appearance:auto;padding:10px;margin:0;color:var(--text)}
.sb-trend select+select{flex:0 1 134px}
.sb-trend .trend-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:22px 0}
.sb-trend strong{display:block;color:var(--text);font:500 clamp(18px,2vw,25px)/1.5 var(--mono)}
@media(max-width:760px){.sb-trend .trend-grid{grid-template-columns:repeat(2,1fr)}}
.sb-trend .trend-grid span{background:#1c1d25;border:1px solid #32333e;border-radius:12px;padding:clamp(10px,1.6vw,20px)}
.sb-trend .trend-grid strong{margin-top:8px;letter-spacing:-.05em}
.sb-trend .trend-grid span:first-child strong{color:#bbaaff}
.sb-trend .trend-grid span:nth-child(2) strong{color:#6ce4ca}
.sb-trend .trend-grid span:last-child strong{color:#92bfff}
.sb-trend svg{display:block;width:100%;height:172px;touch-action:pan-y;cursor:crosshair;outline-offset:5px}
.sb-trend output,.sb-trend .trend-note{display:block;font-size:13px;margin-top:10px}
.sb-trend output{color:#c7d9f3;font-family:var(--mono)}
.sb-trend .trend-actions{border-top:1px solid #30313c;padding-top:16px;margin-top:16px;justify-content:flex-start}
.sb-trend .trend-actions button{font-size:13px;padding:9px 14px;min-height:40px}
.sb-trend .trend-empty{margin-top:9px}
</style>
<div class="trend-row">
  <h3>Performance history</h3>
  <div class="trend-filter" hidden>
    <select aria-label="Chart workload and settings"></select>
    <select aria-label="Runs to display"><option value="10">Last 10</option><option value="30">Last 30</option><option value="200">All runs</option></select>
  </div>
</div>
<div class="trend-empty">Complete a benchmark to track your performance here.</div>
<div class="trend-data" hidden>
  <span class="trend-note trend-context"></span>
  <div class="trend-grid">
    <span>Latest <strong></strong></span>
    <span>Best shown <strong></strong></span>
    <span>From first shown <strong></strong></span>
    <span>Runs shown <strong></strong></span>
  </div>
  <svg role="slider" tabindex="0" aria-label="Explore runs in order with the arrow keys" aria-valuemin="1"></svg>
  <output></output>
</div>
<div class="trend-row trend-actions" hidden>
  <button type="button">Save on this device</button>
  <button type="button">Clear history</button>
  <span role="status"></span>
</div>
<span class="trend-note">Save up to 200 run summaries on this browser. New runs stay in this tab until you save again. No device profile is stored.</span>
`;

function plot(svg, output, rows) {
  const width = Math.max(220, svg.clientWidth);
  const values = rows.map((r) => r.value),
    max = Math.max(...values),
    min = Math.min(...values);
  const pad = Math.max(max * 0.05, (max - min) * 0.15);
  const bottom = Math.max(0, min - pad),
    top = max + pad;
  const tickNum = new Intl.NumberFormat(undefined, {
    notation: "compact",
    maximumFractionDigits: 2,
  });
  const left = 62,
    right = width - 10;
  const x = (i) =>
    rows.length === 1
      ? (left + right) / 2
      : left + (i / (rows.length - 1)) * (right - left);
  const y = (v) => 12 + (133 * (top - v)) / (top - bottom);
  const line = values.map((v, i) => x(i) + "," + y(v)).join(" ");
  svg.setAttribute("viewBox", "0 0 " + width + " 172");
  svg.setAttribute("aria-valuemax", rows.length);
  svg.replaceChildren();
  const add = (name, attrs, text) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [key, v] of Object.entries(attrs)) el.setAttribute(key, v);
    if (text !== undefined) el.textContent = text;
    svg.append(el);
    return el;
  };
  const style = {
    fill: "#9fb5d2",
    "font-size": "11",
    "font-family": "var(--mono)",
  };
  for (let j = 0; j < 5; j++) {
    const v = bottom + (j / 4) * (top - bottom),
      yy = y(v);
    add("line", {
      x1: left,
      x2: right,
      y1: yy,
      y2: yy,
      stroke: "#393948",
      "stroke-dasharray": "4 4",
    });
    add("text", { ...style, x: 0, y: yy + 4 }, tickNum.format(v));
  }
  if (rows.length > 1) {
    add("polygon", {
      points: left + ",145 " + line + " " + right + ",145",
      fill: "#ac9cff",
      "fill-opacity": ".10",
    });
    add("polyline", {
      points: line,
      fill: "none",
      stroke: "#ac9cff",
      "stroke-width": 2.4,
      "stroke-linejoin": "round",
    });
    add("text", { ...style, x: left, y: 167 }, "First");
    add("text", { ...style, x: right, y: 167, "text-anchor": "end" }, "Latest");
  }
  if (rows.length <= 30)
    values.forEach((v, i) =>
      add("circle", {
        cx: x(i),
        cy: y(v),
        r: 3.5,
        fill: "#c6baff",
        stroke: "#091322",
      }),
    );
  const marker = add("line", {
    y1: 10,
    y2: 145,
    stroke: "#86c1ff",
    "stroke-opacity": 0.65,
  });
  const dot = add("circle", {
    r: 5,
    fill: "#091322",
    stroke: "#85fffa",
    "stroke-width": 3,
  });
  let current;
  function inspect(i) {
    current = Math.max(0, Math.min(rows.length - 1, i));
    const row = rows[current],
      xx = x(current);
    marker.setAttribute("x1", xx);
    marker.setAttribute("x2", xx);
    dot.setAttribute("cx", xx);
    dot.setAttribute("cy", y(row.value));
    const summary =
      "Run " +
      (current + 1) +
      " of " +
      rows.length +
      " · " +
      number.format(row.value) +
      " " +
      row.unit +
      " · " +
      date.format(new Date(row.measured_at));
    output.textContent = summary;
    svg.setAttribute("aria-valuenow", current + 1);
    svg.setAttribute("aria-valuetext", summary);
  }
  inspect(rows.length - 1);
  svg.onpointermove = svg.onpointerdown = (e) => {
    const xx =
      ((e.clientX - svg.getBoundingClientRect().left) * width) /
      svg.clientWidth;
    inspect(Math.round(((xx - left) / (right - left)) * (rows.length - 1)));
  };
  svg.onkeydown = (e) => {
    const next = {
      ArrowLeft: current - 1,
      ArrowDown: current - 1,
      ArrowRight: current + 1,
      ArrowUp: current + 1,
      Home: 0,
      End: rows.length - 1,
    };
    if (Object.hasOwn(next, e.key)) {
      e.preventDefault();
      inspect(next[e.key]);
    }
  };
}

// Keep the preview suite separate from ranked runs and other scoring scales.
export function recentSB2(points, count) {
  const latest = points.reduce(
    (last, point) =>
      point.workload === "sb2" &&
      (!last || Date.parse(point.measured_at) >= Date.parse(last.measured_at))
        ? point
        : last,
    null,
  );
  return latest ? seriesFor(points, latest, count) : [];
}

function initScorecard(root) {
  if (!root) return () => {};
  const range = root.querySelector("select");
  const delta = root.querySelector(".delta");
  const bars = root.querySelector(".bars");
  function update(points) {
    const rows = recentSB2(points, Number(range.value));
    const n = rows.length;
    const latest = rows.at(-1)?.value;
    range.disabled = n === 0;
    root.querySelector(".latest-value").textContent = n
      ? number.format(latest)
      : "—";
    root.querySelector("#trend-count").textContent = n
      ? n + (n === 1 ? " run" : " runs")
      : "No runs yet";
    root.querySelector("#trend-label").textContent =
      n > 1
        ? "Points compared with first run shown"
        : n
          ? "Points · Run SB2 again to compare."
          : "Run SB2 to see your first score.";
    delta.hidden = n < 2;
    if (n > 1) {
      const change = 100 * (latest / rows[0].value - 1);
      delta.textContent = (change > 0 ? "+" : "") + number.format(change) + "%";
      delta.classList.toggle("loss", change < 0);
    }
    const peak = Math.max(1, ...rows.map((row) => row.value));
    bars.replaceChildren(
      ...rows.map((row) => {
        const bar = document.createElement("i");
        bar.style.height = (100 * row.value) / peak + "%";
        bar.title =
          date.format(new Date(row.measured_at)) +
          " · " +
          number.format(row.value) +
          " points";
        return bar;
      }),
    );
    range.onchange = () => update(points);
  }
  return update;
}

export function initHistory(root) {
  const updateScorecard = initScorecard(document.getElementById("latest-sb2"));
  if (!root) return () => {};
  root.classList.add("sb-trend");
  root.innerHTML = template;
  const [series, range] = root.querySelectorAll("select");
  const [latest, best, delta, count] = root.querySelectorAll("strong");
  const [save, clear] = root.querySelectorAll("button");
  const select = (s) => root.querySelector(s);
  const svg = select("svg"),
    output = select("output"),
    status = select('[role="status"]');
  let points = [],
    saved = false;
  try {
    const raw = localStorage.getItem(key);
    saved = raw !== null;
    if (saved) {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw Error();
      points = parsed.slice(-limit).map(historyPoint).filter(Boolean);
      status.textContent = "Loaded " + points.length + " saved runs.";
    }
  } catch {
    status.textContent = "Saved history could not be loaded.";
  }
  let rows = [];
  function refresh() {
    if (!points.length) {
      rows = [];
      svg.replaceChildren();
      svg.onpointerdown = svg.onpointermove = svg.onkeydown = null;
      output.textContent = "";
      return;
    }
    rows = seriesFor(points, points[Number(series.value)], Number(range.value));
    const value = rows.at(-1).value;
    select(".trend-context").textContent = labelFor(rows.at(-1));
    count.textContent = rows.length;
    latest.textContent = number.format(value);
    best.textContent = number.format(Math.max(...rows.map((r) => r.value)));
    const change = 100 * (value / rows[0].value - 1);
    delta.textContent =
      rows.length === 1
        ? "—"
        : (change > 0 ? "+" : "") + number.format(change) + "%";
    delta.style.color = change > 0 ? "#63f1c0" : change < 0 ? "#ffad98" : "";
    plot(svg, output, rows);
  }
  function render() {
    updateScorecard(points);
    select(".trend-empty").hidden = !!points.length;
    select(".trend-data").hidden = select(".trend-filter").hidden =
      !points.length;
    select(".trend-actions").hidden =
      !points.length && !saved && !status.textContent;
    clear.hidden = !points.length && !saved;
    save.hidden = !points.length;
    series.replaceChildren();
    const seen = new Set();
    for (let i = points.length - 1; i >= 0; i--) {
      const id = group(points[i]);
      if (!seen.has(id)) series.add(new Option(labelFor(points[i]), i));
      seen.add(id);
    }
    refresh();
  }
  range.onchange = series.onchange = refresh;
  save.onclick = () => {
    try {
      localStorage.setItem(key, JSON.stringify(points));
      saved = true;
      status.textContent =
        "Saved " + points.length + " run summaries on this device.";
    } catch {
      status.textContent =
        "Storage unavailable. History is still visible in this tab.";
    }
  };
  clear.onclick = () => {
    if (
      !confirm(
        "Clear the chart and saved history for all workloads? Results in this tab will remain available.",
      )
    )
      return;
    try {
      localStorage.removeItem(key);
      saved = false;
      points = [];
      status.textContent = "History cleared.";
      render();
    } catch {
      status.textContent = "Browser storage could not be cleared.";
    }
  };
  render();
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => {
      if (rows.length && svg.clientWidth) plot(svg, output, rows);
    }).observe(svg);
  }
  return (run) => {
    const point = historyPoint(run);
    if (!point) return;
    points = [...points, point].slice(-limit);
    status.textContent = "Unsaved changes";
    render();
  };
}
