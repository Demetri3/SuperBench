// Buttons enhance the existing controls. The scan, form and export paths still
// read the original fields. Free-form entries never modify the model catalog.
import { suggestions } from "./games.js";
import { fields } from "./workloads.js";

const numbers = (values, unit) => values.map(n => (n + " " + unit).trim());
const presets = {
  cpu: suggestions("cpu"),
  gpu: suggestions("gpu"),
  ram: numbers([2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128], "GB"),
  os: ["Android", "iOS", "iPadOS", "Windows 11", "Windows 10", "macOS", "Linux", "ChromeOS", "SteamOS"],
  threads: numbers([2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 32, 48, 64], ""),
  refresh: numbers([60, 75, 90, 100, 120, 144, 165, 180, 240, 360, 480], "Hz"),
  display: ["1280 × 720", "1366 × 768", "1920 × 1080", "1920 × 1200", "2560 × 1440", "3440 × 1440", "3840 × 2160", "720 × 1600", "1080 × 2340", "1080 × 2400", "1440 × 3200"],
  browser: ["Chrome", "Edge", "Firefox", "Safari", "Samsung Internet", "Opera", "Brave"],
};
const icons = {
  category: "Monitor", cpu: "Cpu", gpu: "Gpu", ram: "MemoryStick",
  os: "Layers", threads: "Activity", display: "Monitor", refresh: "Gauge",
  browser: "CodeXml", device: "Monitor", sync: "Activity", game: "CirclePlay",
};

function vendor(key, name) {
  if (key === "cpu") return name.startsWith("i") ? "Intel" : "AMD";
  if (key === "gpu") {
    if (/^(Arc|HD)/.test(name)) return "Intel";
    return name.startsWith("R") && !name.startsWith("RTX") ? "AMD" : "NVIDIA";
  }
  return "";
}
const compact = s => s.toLowerCase().replace(/[\s-]/g, "").replaceAll("×", "x");

export function choices(key, query = "", brand = "") {
  const terms = query.toLowerCase().trim().split(/\s+/).map(compact);
  return presets[key].filter(name => {
    const make = vendor(key, name);
    const family = make === "NVIDIA" ? "GeForce" : make === "AMD" && key === "gpu"
      ? "Radeon" : make === "Intel" && key === "cpu" ? "Core" : "";
    const index = compact([make, family, name].join(" "));
    return (!brand || make === brand) && terms.every(term => index.includes(term));
  });
}

function el(tag, cls, text = "") {
  const item = document.createElement(tag);
  item.className = cls;
  item.textContent = text;
  return item;
}
function icon(name) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  const use = document.createElementNS(ns, "use");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  use.setAttribute("href", "./icons.svg#" + name);
  svg.append(use);
  return svg;
}
function button(cls, title, action) {
  const b = el("button", cls, title);
  b.type = "button";
  b.onclick = action;
  return b;
}

export function initPickers(inputs) {
  const dialog = el("dialog", "picker");
  if (!dialog.showModal) return () => {};
  dialog.id = "picker";
  dialog.setAttribute("aria-labelledby", "picker-title");
  const heading = el("div", "picker-heading");
  const symbol = el("span", "picker-symbol");
  const title = el("h2", "", "");
  title.id = "picker-title";
  const close = button("picker-close", "", () => dialog.close());
  close.setAttribute("aria-label", "Close choices");
  close.append(icon("X"));
  heading.append(symbol, title, close);
  const search = el("input", "picker-search");
  search.type = "search";
  search.maxLength = 90;
  search.spellcheck = false;
  search.autocomplete = "off";
  search.enterKeyHint = "done";
  const bar = el("div", "picker-bar");
  bar.append(search);
  const tabs = el("div", "picker-tabs");
  const list = el("div", "picker-list");
  const status = el("span", "picker-status");
  status.setAttribute("role", "status");
  const clear = button("picker-clear", "Clear", () => choose(""));
  const foot = el("div", "picker-foot");
  const edit = button("picker-edit", "Edit value", () => {
    search.value = active.control.value;
    brand = "";
    draw();
    search.focus();
    search.select();
  });
  foot.append(status, edit, clear);
  dialog.append(heading, bar, tabs, list, foot);
  document.body.append(dialog);
  let active, brand;
  const bindings = [];
  function update() {
    for (const {control, trigger, display, editable, label} of bindings) {
      const selected = editable ? control.value : control.selectedOptions[0]?.text;
      display.textContent = selected || "Choose or enter";
      trigger.classList.toggle("empty", !control.value);
      trigger.setAttribute("aria-label", label + ", " + display.textContent);
      if (control.validity.valid) trigger.removeAttribute("aria-invalid");
    }
  }
  function choose(value) {
    const {control} = active;
    control.value = value;
    dialog.close();
    control.dispatchEvent(new Event("input", {bubbles:true}));
    control.dispatchEvent(new Event("change", {bubbles:true}));
    update();
  }
  function draw() {
    const {key, control, editable} = active;
    const term = search.value.trim();
    const options = editable ? choices(key, term, brand).map(name => ({text:name, value:name}))
      : [...control.options].filter(o => !o.disabled && (o.value || (!control.required && key !== "category")));
    list.replaceChildren();
    const match = options.find(o => compact(o.value) === compact(term));
    const custom = term && !match;
    const add = (value, text, make = "") => {
      const row = button("picker-row", "", () => choose(value));
      const selected = control.value === value;
      row.setAttribute("aria-pressed", String(selected));
      row.append(el("span", "picker-name", text));
      if (make) row.append(el("small", "picker-brand", make));
      if (selected) row.append(icon("Check"));
      list.append(row);
    };
    if (editable && !term && !brand && control.value && !presets[key].includes(control.value))
      add(control.value, control.value, "Current");
    for (const opt of options) add(opt.value, opt.text, vendor(key, opt.value));
    if (custom) {
      add(term, "Use “" + term + "”");
      const manual = list.lastChild;
      manual.classList.add("picker-custom");
      if (options.length > 1) list.children[1].before(manual);
    }
    status.textContent = !options.length ? "No preset matches" :
      options.length + (editable ? (options.length === 1 ? " suggestion" : " suggestions") :
        (options.length === 1 ? " option" : " options"));
    list.scrollTop = 0;
    for (const tab of tabs.children)
      tab.setAttribute("aria-pressed", String(tab.value === brand));
  }
  function fit() {
    const viewport = window.visualViewport;
    if (!viewport || !dialog.open) return;
    dialog.classList.toggle("short", viewport.height < 415);
    dialog.classList.toggle("compact", viewport.height < 290);
    dialog.style.setProperty("--available", viewport.height + "px");
    dialog.style.setProperty("--keyboard", Math.max(0, innerHeight - viewport.height - viewport.offsetTop) + "px");
  }
  function open(binding) {
    active = binding;
    const {key, label, control, editable} = binding;
    title.textContent = label;
    symbol.replaceChildren(icon(icons[key] || "SlidersHorizontal"));
    dialog.dataset.kind = key;
    dialog.classList.toggle("searchable", editable);
    bar.hidden = !editable;
    search.value = "";
    search.placeholder = key === "gpu" || key === "cpu" ? "Search or type a model" : "Search or enter a value";
    search.setAttribute("aria-label", "Search or enter " + label.toLowerCase());
    edit.hidden = !editable || !control.value;
    clear.hidden = !control.value || (!editable && key !== "category");
    brand = "";
    tabs.replaceChildren();
    if (key === "cpu" || key === "gpu") {
      for (const make of ["", ...new Set(presets[key].map(n => vendor(key,n)))]) {
        const tab = button("", make || "All", () => { brand = make; draw(); });
        tab.value = make;
        tabs.append(tab);
      }
    }
    draw();
    dialog.showModal();
    fit();
    const chosen = list.querySelector('[aria-pressed="true"]');
    if (chosen) list.scrollTop = chosen.offsetTop - list.clientHeight / 2 + chosen.offsetHeight / 2;
    if (editable && matchMedia("(pointer:fine) and (min-width:751px)").matches)
      search.focus();
    else (chosen || list.firstChild)?.focus({preventScroll:true});
    window.visualViewport?.addEventListener("resize", fit);
    window.visualViewport?.addEventListener("scroll", fit);
  }
  dialog.onclose = () => {
    if (dialog.open) return;
    window.visualViewport?.removeEventListener("resize", fit);
    window.visualViewport?.removeEventListener("scroll", fit);
    search.value = "";
    list.replaceChildren();
  };
  dialog.onclick = e => {
    if (e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
      dialog.close();
  };
  search.oninput = draw;
  search.onkeydown = e => {
    if (e.isComposing) return;
    if (e.key === "Enter" && search.value.trim()) {
      e.preventDefault();
      const text = search.value.trim();
      choose(presets[active.key].find(n => compact(n) === compact(text)) || text);
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      list.firstChild?.focus();
    }
  };
  list.onkeydown = e => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const target = e.key === "Home" ? list.firstChild : e.key === "End" ? list.lastChild :
        e.key === "ArrowDown" ? e.target.nextElementSibling :
        e.target.previousElementSibling || (active.editable && search);
      if (target) target.focus();
    }
  };
  function bind(key, label, control, editable = false) {
    const trigger = button("picker-trigger", "", () => open(binding));
    trigger.dataset.kind = key;
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-controls", dialog.id);
    const display = el("span", "picker-value");
    trigger.append(icon(icons[key] || "SlidersHorizontal"), display, icon("ChevronDown"));
    const binding = {key, label, control, trigger, display, editable};
    bindings.push(binding);
    control.hidden = true;
    const container = control.closest("label");
    control.before(trigger);
    container.after(control);
    if (!control.id) control.id = "picker-source-" + key;
    trigger.id = "choose-" + control.id;
    trigger.closest("label").htmlFor = trigger.id;
    // Keep required selects in FormData and direct validation to their visible button.
    control.oninvalid = event => {
      event.preventDefault();
      trigger.setAttribute("aria-invalid", "true");
      if (control.form.querySelector(":invalid") === control) trigger.focus();
    };
    trigger.onkeydown = e => {
      if (["ArrowUp","ArrowDown"].includes(e.key)) {e.preventDefault();open(binding);}
    };
  }
  bind("category", "Device class", document.getElementById("device-class"));
  for (const key of Object.keys(presets)) bind(key, fields[key], inputs[key].input, true);
  for (const select of document.querySelectorAll("#advisor select, #game-choice"))
    bind(select.name || "game", select.parentElement.firstChild.textContent.trim(), select);
  document.getElementById("advisor").addEventListener("reset", () => queueMicrotask(() => {
    for (const {trigger} of bindings) trigger.removeAttribute("aria-invalid");
    update();
  }));
  update();
  return update;
}
