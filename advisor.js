import {
  platforms,
  detectPlatform,
  buildPlan,
  frameStats,
} from "./guidance.js";
import { games, assess, suggestions } from "./games.js";

const get = (id) => document.getElementById(id);
function node(tag, value = "") {
  const el = document.createElement(tag);
  el.textContent = value;
  return el;
}
function describe(device, keys) {
  return keys
    .map((key) => {
      const item = device[key];
      return item
        ? item.value +
            (item.source === "User-entered" ? "" : " (" + item.source + ")")
        : null;
    })
    .filter(Boolean)
    .join("  ·  ");
}

function renderGame(device) {
  const game = games[get("game-choice").selectedIndex];
  const { cpu, gpu, ram, matched, issues } = assess(
    game,
    device,
    get("ad-device").value,
  );
  get("game-specs").textContent =
    describe(device, ["cpu", "gpu", "ram", "os"]) || "No hardware entered yet";
  get("game-heading").textContent =
    matched >= 0
      ? "Estimated target · " + game.tiers[matched].target
      : "Compatibility unconfirmed";
  get("game-message").textContent =
    matched >= 0
      ? "Highest matching publisher tier for your desktop CPU, GPU and RAM. Your actual frame rate may differ."
      : issues.join(" · ") + ". An unlisted model may still run the game.";
  const tiers = get("game-tiers");
  tiers.replaceChildren();
  game.tiers.forEach((tier, i) => {
    const card = node("div");
    card.className = "tier" + (i === matched ? " selected" : "");
    card.append(node("strong", tier.target));
    for (const [name, value, level] of [
      ["CPU", tier.cpu.join(" / "), cpu],
      ["GPU", tier.gpu.join(" / "), gpu],
      ["RAM", tier.ram + " GB", ram == null ? -1 : ram >= tier.ram ? i : i - 1],
    ]) {
      const cell = node("div");
      const label = node(
        "span",
        name +
          (level >= i
            ? " · met"
            : level >= 0 || (name === "RAM" && ram)
              ? " · below"
              : " · unknown"),
      );
      if (level >= i) label.className = "met";
      cell.append(label, node("div", value));
      card.append(cell);
    }
    tiers.append(card);
  });
  get("game-source").href = game.source;
  get("game-notes").textContent = "64-bit Windows PC. " + game.notes;
}
function initFrameForm() {
  const output = get("frame-output"),
    form = get("frame-form"),
    target = get("ad-target");
  const clear = () => output.replaceChildren();
  form.oninput = form.onreset = clear;
  target.addEventListener("input", clear);
  form.onsubmit = (event) => {
    event.preventDefault();
    clear();
    if (!target.reportValidity()) return;
    const input = new FormData(form);
    const runs = [];
    for (const key of ["before", "after"]) {
      const raw = input.get(key);
      if (key === "after" && !raw.trim()) break;
      try {
        runs.push(frameStats(raw, Number(target.value)));
      } catch (error) {
        output.append(
          node(
            "p",
            (key === "before" ? "Before — " : "After — ") + error.message,
          ),
        );
        return;
      }
    }
    const [first, second] = runs;
    const list = node("div");
    list.className = "frame-grid";
    for (const [key, label, unit] of [
      ["low", "1% low", " FPS"],
      ["p99", "P99 frame time", " ms"],
      ["average", "Average", " FPS"],
      ["over", "Over budget", "%"],
    ]) {
      if (first[key] == null) continue;
      const card = node("div");
      const text = runs.map((run) => run[key].toFixed(2)).join(" → ") + unit;
      card.append(node("span", label), node("strong", text));
      if (second) {
        const delta = second[key] - first[key];
        const gain = key === "over" ? delta : (100 * delta) / first[key];
        const change = node(
          "small",
          (gain > 0 ? "+" : "") +
            gain.toFixed(2) +
            (key === "over" ? " pp" : "%"),
        );
        if (Math.abs(gain) >= 0.005)
          change.className =
            gain > 0 === ["low", "average"].includes(key) ? "met" : "worse";
        card.append(change);
      }
      list.append(card);
    }
    output.append(
      node(
        "p",
        runs
          .map(
            (run, i) =>
              (i ? "After" : "Before") +
              " · " +
              run.frames +
              " frames · " +
              run.tail +
              " in slowest 1%",
          )
          .join(" / "),
      ),
      list,
    );
    if (target.value) {
      const run = runs.at(-1);
      const insight =
        run.average < +target.value
          ? "Average FPS falls short of your target. Try reducing sustained workload first."
          : run.low < +target.value
            ? "Average FPS meets your target, but the slowest 1% fall short. Prioritize tests that isolate brief stalls over raising average FPS."
            : "The average and 1% low meet your target. Check individual spikes and display cadence if motion still feels uneven.";
      output.append(node("p", (second ? "After — " : "") + insight));
    }
    if (runs.some((run) => run.tail < 10))
      output.append(
        node(
          "p",
          "Short capture. Fewer than ten frames determine at least one low. Repeat with a longer sample.",
        ),
      );
    if (second)
      output.append(
        node(
          "p",
          "Repeat at least three times under the same conditions. A single comparison cannot establish cause.",
        ),
      );
  };
  return clear;
}

export function initAdvisor(report, inputs, download) {
  const advisor = get("advisor"),
    os = get("ad-os"),
    panel = get("ad-plan");
  const clearFrames = initFrameForm();
  for (const [key, [name]] of Object.entries(platforms))
    os.add(new Option(name, key));
  for (const key of ["cpu", "gpu", "ram", "os"]) {
    const list = node("datalist");
    list.id = "choices-" + key;
    const options =
      key === "ram"
        ? [4, 8, 16, 32, 64, 128].map((n) => n + " GB")
        : key === "os"
          ? Object.values(platforms)
              .slice(0, 5)
              .map((v) => v[0])
          : suggestions(key);
    for (const name of options) list.append(new Option(name, name));
    inputs[key].input.setAttribute("list", list.id);
    inputs[key].input.setAttribute("autocomplete", "off");
    inputs[key].input.after(list);
  }
  const gamesList = get("game-choice");
  for (const game of games) gamesList.add(new Option(game.title));
  gamesList.onchange = get("ad-device").onchange = () => renderGame(report());
  const invalidate = () => {
    panel.hidden = true;
    get("ad-steps").replaceChildren();
    get("ad-summary").textContent = "";
    get("ad-export").onclick = null;
  };
  advisor.oninput = invalidate;
  advisor.onreset = () => {
    invalidate();
    clearFrames();
    queueMicrotask(() => {
      os.value = detectPlatform(report().os?.value);
      renderGame(report());
    });
  };
  advisor.onsubmit = (event) => {
    event.preventDefault();
    const answers = Object.fromEntries(new FormData(advisor));
    const plan = buildPlan(answers, report());
    const retest = plan.safety
      ? "Pause performance testing until reliable operation returns."
      : "Warm up first. Record three identical 60-second passes, change one thing and repeat. Compare typical 1% lows and P99 times below. Undo any change that hurts stability or responsiveness.";
    get("ad-heading").textContent = plan.safety
      ? "Stability first"
      : "Your tuning plan";
    get("ad-summary").textContent = [plan.summary, plan.budget]
      .filter(Boolean)
      .join("  ·  ");
    get("ad-steps").replaceChildren(
      ...plan.steps.map(({ title, body, verify }) => {
        const li = node("li");
        li.append(node("h4", title), node("p", body), node("p", verify));
        return li;
      }),
    );
    get("ad-retest").textContent = retest;
    get("ad-export").onclick = () =>
      download("superbench-plan.json", {
        version: 1,
        answers,
        ...plan,
        retest,
      });
    panel.hidden = false;
    panel.focus({ preventScroll: true });
    panel.scrollIntoView({ block: "start" });
  };
  let lastOS;
  function refresh() {
    const device = report();
    const raw = device.os?.value;
    if (raw !== lastOS) {
      os.value = detectPlatform(raw);
      lastOS = raw;
    }
    invalidate();
    get("device-line").textContent =
      describe(device, ["cpu", "gpu", "ram", "refresh"]) ||
      "Add optional CPU, GPU, RAM and refresh rate details for more specific advice.";
    renderGame(device);
  }
  refresh();
  return refresh;
}
