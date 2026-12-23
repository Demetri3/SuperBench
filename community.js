import { rankedId, rankedSummary } from "./ranked.mjs";
import { components } from "./sb2.mjs";
import { showCalibration } from "./reference.mjs";
import {
  readComparison,
  points,
  quality as originalQuality,
  unpack,
  composite,
  suiteFor,
  BASELINES,
} from "./score.js";
import {
  workloads as originalWorkloads,
  fields,
  median,
  service,
  categories,
} from "./workloads.js";

const workloads = {
  [rankedId]: ["System", "SB2 Ranked", "points"],
  ...originalWorkloads,
};
const quality = (id, passes) =>
  id === rankedId
    ? (rankedSummary(passes)?.spread ?? Infinity)
    : originalQuality(id, passes);
const get = (id) => document.getElementById(id);
const hosted = location.origin === service;
const panel = get("community");
const content = get("community-content");
const boardTest = get("board-test");
const boardDevice = get("board-device");
const search = get("board-search");
const storageKey = "superbench-pending-v1";
const format = (x) => x.toLocaleString(undefined, { maximumFractionDigits: 3 });
const categoryOption = (name) => new Option(name, name);
let deviceReport;
let measuring;
let account;
let selected = [];
let board = [];
let localRuns = [];
let guest;
let requestVersion = 0;

const pointLabel = (id, raw) =>
  id === rankedId
    ? format(raw) + " SB2 pts"
    : points(id, raw) +
      (id === "sb1" ? " SB1 pts" : id === "core1" ? " Core pts" : " pts");
const resultLabel = (id, raw) =>
  pointLabel(id, raw) +
  (id === rankedId || suiteFor(id)
    ? ""
    : " · " + format(raw) + " " + workloads[id][2]);
const suggestedClass = () => get("device-class").value;

function element(tag, label = "", style = "") {
  const el = document.createElement(tag);
  el.textContent = label;
  el.className = style;
  return el;
}
function button(label, action, style = "") {
  const el = element("button", label, style);
  el.onclick = action;
  return el;
}
function link(label, url, style = "button primary") {
  const el = element("a", label, style);
  el.href = url;
  el.target = "_top";
  return el;
}
function field(label, input) {
  const wrap = element("label", label, "field");
  wrap.append(input);
  return wrap;
}
function dialog(title) {
  get("community-title").textContent = title;
  get("community-status").textContent = "";
  content.replaceChildren();
  if (!panel.open) panel.showModal();
}
function status(message) {
  get("community-status").textContent = message;
}
function addRow(section, values, heading = false) {
  const tr = element("tr");
  for (const value of values) {
    const cell = element(heading ? "th" : "td");
    if (value instanceof Node) cell.append(value);
    else cell.textContent = value;
    tr.append(cell);
  }
  section.append(tr);
}
function makeTable(target, columns) {
  const table = element("table");
  addRow(table.createTHead(), columns, true);
  target.replaceChildren(table);
  return table.createTBody();
}
function localEntry(sample) {
  const index = localRuns.indexOf(sample);
  return {
    id: sample === guest ? "shared" : "local-" + index,
    handle: sample === guest ? "Shared run" : "Local run " + (index + 1),
    score: sample.median,
    workload: sample.workload,
    passes: sample.passes,
    specs: {},
    category:
      sample === guest
        ? "Shared · unverified"
        : get("device-class").value || "This device",
  };
}
function showLocalOptions() {
  const options = get("local-options");
  options.replaceChildren();
  const runs = localRuns.filter((s) => s.workload === boardTest.value);
  if (guest?.workload === boardTest.value) runs.unshift(guest);
  options.hidden = !runs.length;
  if (!runs.length) return;
  options.append(element("span", "Compare runs"));
  for (const sample of runs) {
    const entry = localEntry(sample);
    const index = selected.findIndex((s) => s.id === entry.id);
    const option = button(
      entry.handle + " · " + pointLabel(entry.workload, entry.score),
      () => {
        if (index < 0) selected.push(entry);
        else selected.splice(index, 1);
        renderComparison();
        displayBoard();
      },
      "small",
    );
    option.setAttribute("aria-pressed", String(index >= 0));
    option.disabled = selected.length >= 4 && index < 0;
    options.append(option);
  }
}
function renderComparison() {
  showLocalOptions();
  get("compare").hidden = !selected.length;
  if (!selected.length) return;
  const rows = makeTable(get("comparison"), [
    "Measurement",
    ...selected.map((r) => r.handle),
  ]);
  addRow(rows, ["Device", ...selected.map((r) => r.category)]);
  const id = selected[0].workload;
  const unit = workloads[id][2];
  addRow(rows, ["Score", ...selected.map((r) => pointLabel(id, r.score))]);
  if (id === rankedId) {
    for (const [key, [name, , , units]] of Object.entries(components))
      addRow(rows, [
        name,
        ...selected.map(
          (r) => format(rankedSummary(r.passes).rates[key]) + " " + units,
        ),
      ]);
  } else if (suiteFor(id)) {
    suiteFor(id).forEach((key, i) =>
      addRow(rows, [
        workloads[key][0],
        ...selected.map((r) =>
          resultLabel(key, unpack(r.passes, id)[i].median),
        ),
      ]),
    );
  } else
    addRow(rows, [
      "Median",
      ...selected.map((r) => format(r.score) + " " + unit),
    ]);
  addRow(rows, [
    "Vs. first",
    ...selected.map((r, i) =>
      i
        ? ((r.score / selected[0].score - 1) * 100).toFixed(1) + "%"
        : "Baseline",
    ),
  ]);
  if (id !== rankedId && !suiteFor(id))
    addRow(rows, [
      "Passes",
      ...selected.map((r) => r.passes.map(format).join(" / ")),
    ]);
  addRow(rows, [
    "Spread",
    ...selected.map((r) => format(quality(r.workload, r.passes) * 100) + "%"),
  ]);
  for (const [key, label] of Object.entries(fields)) {
    if (selected.some((r) => r.specs[key]))
      addRow(rows, [
        label,
        ...selected.map((r) =>
          r.specs[key]
            ? r.specs[key].value + " · " + r.specs[key].source
            : "Unknown",
        ),
      ]);
  }
  if (selected.length === 1) {
    const ratio =
      id === rankedId
        ? selected[0].score / 10000
        : suiteFor(id)
          ? selected[0].score / 1000
          : selected[0].score / BASELINES[id];
    addRow(rows, [
      "Vs. reference",
      ratio.toFixed(2) +
        (id === rankedId
          ? "× the 10,000-point baseline"
          : "× the 1,000-point baseline"),
    ]);
  }
}
function displayBoard() {
  const container = get("board");
  const message = get("board-message");
  container.replaceChildren();
  const query = search.value.toLowerCase().trim();
  const matches = board.filter((r) =>
    [r.handle, ...Object.values(r.specs).map((f) => f.value)]
      .join(" ")
      .toLowerCase()
      .includes(query),
  );
  if (!matches.length) {
    message.textContent = board.length
      ? "No hardware matches. Clear the filter to see all entries."
      : "No eligible results in this category yet. Publish a measured run to enter the rankings.";
    return;
  }
  message.textContent =
    "Showing " +
    matches.length +
    " of " +
    board.length +
    " ranked users · top 100 for these filters";

  const table = makeTable(container, [
    "Rank",
    "Member",
    "System",
    "Score",
    "Spread",
    "Compare",
  ]);
  for (const entry of matches) {
    const identity = element("strong", "@" + entry.handle);
    identity.append(
      element("small", new Date(entry.created).toLocaleDateString()),
    );
    const system = element(
      "span",
      entry.specs.model?.value || entry.specs.cpu?.value || entry.category,
    );
    system.append(
      element(
        "small",
        [entry.specs.gpu?.value, entry.specs.os?.value]
          .filter(Boolean)
          .join(" · "),
      ),
    );
    const index = selected.findIndex((r) => r.id === entry.id);
    const toggle = button(
      index === -1 ? "Compare" : "Remove",
      () => {
        if (index === -1) selected.push(entry);
        else selected.splice(index, 1);
        renderComparison();
        displayBoard();
      },
      "text-action",
    );
    toggle.disabled = selected.length === 4 && index < 0;
    addRow(table, [
      "#" + entry.rank,
      identity,
      system,
      resultLabel(entry.workload, entry.score),
      format(quality(entry.workload, entry.passes) * 100) + "%",
      toggle,
    ]);
  }
}
async function loadBoard(local = null) {
  if (measuring()) return;
  const version = ++requestVersion;
  selected = local ? [local] : [];
  if (guest?.workload === boardTest.value && local?.id !== "shared")
    selected.push(localEntry(guest));
  renderComparison();
  board = [];
  showCalibration(null);
  get("board").replaceChildren();
  const message = get("board-message");
  message.textContent = "Loading ranked results…";
  try {
    const args = new URLSearchParams({
      workload: boardTest.value,
      category: boardDevice.value,
    });
    const response = await fetch(service + "/api/board?" + args, {
      credentials: "omit",
      cache: "no-store",
    });
    if (!response.ok) throw Error();
    const data = await response.json();
    if (version !== requestVersion) return;
    board = data.entries;
    if (boardTest.value === rankedId)
      showCalibration(data.calibration, boardDevice.value);
    displayBoard();
  } catch {
    if (version !== requestVersion) return;
    message.textContent = "Could not load rankings here. ";
    message.append(
      link("Open SuperBench Community", service + "/#rankings", "text-action"),
    );
  }
}
export function compareLocal(sample) {
  search.value = "";
  boardTest.value = sample.workload;
  const local = localEntry(sample);
  loadBoard(local);
  get("rankings").scrollIntoView();
}
export function offerLink(sample) {
  dialog("Share a comparison");
  const url = new URL(location.pathname, location.origin);
  url.hash =
    "compare=" +
    encodeURIComponent(JSON.stringify([sample.workload, sample.passes]));
  const input = element("input");
  input.readOnly = true;
  input.value = url.href;
  input.onclick = () => input.select();
  content.append(
    element("p", resultLabel(sample.workload, sample.median)),
    element(
      "p",
      "Anyone with this link can compare your test and raw measurements. It contains no account or device details and doesn’t publish to rankings.",
    ),
    field("Comparison link", input),
    button(
      "Copy link",
      async () => {
        try {
          await navigator.clipboard.writeText(input.value);
          status("Comparison link copied.");
        } catch {
          input.select();
          status("Select and copy the link above.");
        }
      },
      "primary",
    ),
  );
}
const login = hosted ? import("./login.mjs") : null;
async function api(path, method = "GET", data) {
  const session = hosted ? await (await login).sessionHeaders() : {};
  const response = await fetch("/api/" + path, {
    method,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "X-SuperBench": "1",
      ...session,
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (response.status === 401) {
    account = null;
    get("account").textContent = "Sign in";
    return null;
  }
  const value = await response.json();
  if (!response.ok)
    throw Error(value.error || "Request failed. Please try again.");
  return value;
}
async function who() {
  account = await api("me");
  get("account").textContent = account?.handle
    ? "@" + account.handle
    : account
      ? "My account"
      : "Sign in";
  return account;
}
function signIn(draft) {
  dialog("Sign in to SuperBench");
  content.append(
    element(
      "p",
      "Choose a public handle when you first publish. Your email stays private. For an existing ChatGPT account, continue with ChatGPT and use your usual Google or email sign-in.",
    ),
  );
  if (draft) {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(draft));
    } catch {
      status("Allow session storage to keep your selection during sign-in.");
      return;
    }
    content.append(
      element(
        "p",
        "The selected data stays in this tab while you sign in. You’ll review it before saving or publishing.",
      ),
    );
  }
  const choices = element("div", "", "login-actions");
  content.append(
    choices,
    link("Continue with ChatGPT", service + "/signin-with-chatgpt?return_to=/"),
  );
  login
    .then((module) => module.addProviders(choices, status))
    .catch(() => status("Additional options are unavailable."));
}
function profileDetails(item) {
  const block = element("details");
  block.append(
    element(
      "summary",
      item.category + " · " + new Date(item.created).toLocaleDateString(),
    ),
  );
  for (const [key, info] of Object.entries(item.specs))
    block.append(
      element("p", fields[key] + " · " + info.value + " (" + info.source + ")"),
    );
  return block;
}
export async function showAccount() {
  if (!hosted) {
    dialog("Sign in to SuperBench");
    content.append(
      element(
        "p",
        "Choose a sign-in method on SuperBench Community. Existing ChatGPT users can use their usual Google or email sign-in there. This opens a new tab and keeps your measurements here.",
      ),
    );
    const sign = link(
      "Continue to SuperBench Community",
      service + "/#account",
    );
    sign.target = "_blank";
    sign.rel = "noopener noreferrer";
    content.append(sign);
    return;
  }
  dialog("My account");
  try {
    if (!(await who())) return signIn();
    get("community-title").textContent = account.handle
      ? "@" + account.handle
      : "My account";
    content.append(element("h3", "Private devices"));
    if (!account.devices?.length)
      content.append(
        element(
          "p",
          "No saved devices yet. Choose Save to account in your device report.",
        ),
      );
    for (const item of account.devices || []) {
      const row = element("div", "", "entry");
      row.append(
        profileDetails(item),
        button("Remove", async () => {
          if (
            !confirm(
              "Remove this private device? Published results keep their own copy of shared details.",
            )
          )
            return;
          try {
            await api("device/" + item.id, "DELETE");
            await showAccount();
          } catch (e) {
            status(e.message);
          }
        }),
      );
      content.append(row);
    }
    content.append(
      element(
        "p",
        account.entries.length
          ? "Your public results"
          : "Signed in. Run a benchmark and choose Publish result to enter the rankings.",
      ),
    );
    for (const entry of account.entries) {
      const row = element("div", "", "entry");
      const [, title, unit] = workloads[entry.workload];
      row.append(
        element(
          "p",
          title +
            " · " +
            resultLabel(entry.workload, entry.score) +
            " · " +
            entry.category,
        ),
        profileDetails(entry),
        button("Delete", async () => {
          if (!confirm("Delete this public result?")) return;
          try {
            await api("result/" + entry.id, "DELETE");
            await showAccount();
            loadBoard();
          } catch (e) {
            status(e.message);
          }
        }),
      );
      content.append(row);
    }
    const auth = await login;
    content.append(
      auth.isExternal()
        ? button("Sign out", async () => {
            try {
              await auth.endLogin();
            } catch {
              status("Sign-out failed. Please retry.");
            }
          })
        : link("Sign out", "/signout-with-chatgpt?return_to=/", "button"),
    );
    if (account.handle || account.devices?.length)
      content.append(
        button(
          "Delete all my SuperBench data",
          async () => {
            if (
              !confirm(
                "Permanently remove your SuperBench Community handle, private devices and every published result?",
              )
            )
              return;
            try {
              await api("account", "DELETE");
              await showAccount();
              loadBoard();
            } catch (e) {
              status(e.message);
            }
          },
          "text-action",
        ),
      );
  } catch {
    status("Unable to load your account. Please try again.");
  }
}

function validDraft(data) {
  return (
    data &&
    ((data.kind === "device" && !data.workload) ||
      (!data.kind &&
        Object.hasOwn(workloads, data.workload) &&
        Array.isArray(data.passes) &&
        data.passes.every((n) => Number.isFinite(n) && n > 0 && n <= 1e10) &&
        quality(data.workload, data.passes) <= 0.2 &&
        Number.isFinite(data.duration_ms) &&
        data.duration_ms > 0 &&
        data.duration_ms <=
          90000 *
            (data.workload === rankedId
              ? 18
              : suiteFor(data.workload)?.length || 1))) &&
    categories.includes(data.category) &&
    data.specs &&
    Object.entries(data.specs).every(
      ([key, item]) =>
        Object.hasOwn(fields, key) &&
        typeof item?.value === "string" &&
        item.value.length <= 90 &&
        [
          "Browser-reported",
          "Estimated",
          "User-entered",
          "Native-reported",
        ].includes(item.source),
    )
  );
}
function review(draft) {
  const posting = hosted && account;
  const privateDevice = draft.kind === "device";
  dialog(
    privateDevice
      ? "Save private device"
      : posting
        ? "Review public result"
        : "Share this result",
  );
  if (privateDevice)
    content.append(
      element(
        "p",
        "Only you can see this saved profile. Publishing a score is a separate action.",
      ),
    );
  else {
    const [, title, unit] = workloads[draft.workload];
    content.append(
      element(
        "p",
        title +
          " · " +
          resultLabel(
            draft.workload,
            draft.workload === rankedId
              ? rankedSummary(draft.passes).score
              : suiteFor(draft.workload)
                ? composite(
                    unpack(draft.passes, draft.workload),
                    draft.workload,
                  )
                : median(draft.passes),
          ),
      ),
    );
  }
  if (draft.workload === rankedId)
    content.append(
      element(
        "p",
        "Publishing makes the 18 rates and selected details public. Your latest published ranked result also contributes to the community calibration medians. You can delete it in My account.",
      ),
    );
  const category = element("select");
  category.append(new Option("Select your device class", ""));
  for (const name of categories) category.append(categoryOption(name));
  category.value = draft.category;
  content.append(field("Device class", category));
  const handle = element("input");
  if (posting && !privateDevice) {
    handle.value = account.handle;
    handle.disabled = Boolean(account.handle);
    handle.maxLength = 24;
    handle.placeholder = "3–24 letters, digits or underscores";
    content.append(field("Public handle", handle));
  }
  const selected = new Map();
  if (Object.keys(draft.specs).length) {
    content.append(element("p", "Optional hardware details"));
    for (const [key, info] of Object.entries(draft.specs)) {
      const checkbox = element("input");
      checkbox.type = "checkbox";
      checkbox.checked = !!draft.include?.includes(key);
      const label = element(
        "label",
        fields[key] + " · " + info.value + " (" + info.source + ")",
        "consent",
      );
      label.prepend(checkbox);
      selected.set(key, checkbox);
      content.append(label);
    }
  }
  const id = posting ? crypto.randomUUID() : null;
  function payload() {
    const specs = {};
    for (const [key, checkbox] of selected)
      if (checkbox.checked)
        specs[key] = {
          value: draft.specs[key].value,
          source: draft.specs[key].source,
        };
    if (privateDevice)
      return {
        kind: "device",
        category: category.value,
        specs,
        ...(posting ? { save: true } : {}),
      };
    const data = {
      workload: draft.workload,
      passes: draft.passes,
      duration_ms: draft.duration_ms,
      category: category.value,
      specs,
    };
    if (posting)
      Object.assign(data, { handle: handle.value.trim(), id, publish: true });
    return data;
  }
  const details = element("details");
  const preview = element("pre");
  details.append(element("summary", "Exact data to share"), preview);
  details.open = true;
  const check = element("input");
  check.type = "checkbox";
  const note = element(
    "label",
    posting
      ? privateDevice
        ? "I approve saving the selected details privately on my account."
        : "I approve publishing this result and the selected details under my public handle."
      : "I approve transferring this selection to SuperBench Community for sign-in and review.",
    "consent",
  );
  note.prepend(check);
  const submit = button(
    posting
      ? privateDevice
        ? "Save privately"
        : "Publish publicly"
      : "Continue to community",
    async () => {
      if (!check.checked) return;
      if (!category.value) {
        status("Select your device class.");
        category.focus();
        return;
      }
      const data = payload();
      if (privateDevice && !Object.keys(data.specs).length) {
        status("Select at least one field to save.");
        return;
      }
      if (!hosted) {
        const target = link(
          "Continue",
          service + "/#review=" + encodeURIComponent(JSON.stringify(data)),
        );
        target.target = "_blank";
        target.rel = "noopener noreferrer";
        target.click();
        status(
          privateDevice
            ? "Complete sign-in and review your private profile in the community tab."
            : "Complete sign-in and publication in the community tab. Return here and refresh rankings to compare.",
        );
        return;
      }
      if (!posting)
        return signIn({ ...data, include: Object.keys(data.specs) });
      if (privateDevice) {
        submit.disabled = true;
        try {
          if (!(await api("device", "POST", data)))
            return signIn({
              kind: "device",
              specs: data.specs,
              category: data.category,
            });
          await showAccount();
        } catch (e) {
          status(e.message);
          submit.disabled = false;
        }
        return;
      }
      if (!/^[a-z][a-z0-9_]{2,23}$/i.test(data.handle)) {
        status(
          "Start with a letter and use 3–24 letters, digits or underscores.",
        );
        return;
      }
      submit.disabled = true;
      try {
        const published = await api("result", "POST", data);
        if (!published)
          return signIn({ ...data, include: Object.keys(data.specs) });
        boardDevice.value = data.category;
        boardTest.value = data.workload;
        search.value = "";
        await who();
        panel.close();
        await loadBoard();
        get("rankings").scrollIntoView();
      } catch (e) {
        status(e.message);
        submit.disabled = false;
      }
    },
    "primary",
  );
  content.append(details, note, submit);
  const update = () => {
    status("");
    preview.textContent = JSON.stringify(payload(), null, 2);
    check.checked = false;
    submit.disabled = true;
  };
  category.onchange = handle.oninput = update;
  for (const checkbox of selected.values()) checkbox.onchange = update;
  check.onchange = () => (submit.disabled = !check.checked);
  update();
}
export function offerPublication(sample) {
  review({
    workload: sample.workload,
    passes: sample.passes,
    duration_ms: sample.duration_ms,
    category: suggestedClass(),
    specs: deviceReport(),
  });
}
export async function initCommunity(report, isMeasuring, runs, prepare) {
  localRuns = [...runs];
  document.addEventListener("ranked-result", (event) => {
    localRuns.push(event.detail);
    showLocalOptions();
  });
  document.addEventListener("result-added", () => localRuns.push(runs.at(-1)));
  document.addEventListener("result-added", showLocalOptions);
  deviceReport = report;
  get("save-private").onclick = () => {
    const specs = report();
    if (!Object.keys(specs).length) {
      dialog("Device report");
      status("Enter at least one detail or approve a local device scan first.");
      return;
    }
    review({ kind: "device", category: suggestedClass(), specs });
  };
  measuring = isMeasuring;
  for (const [id, [group, title]] of Object.entries(workloads))
    boardTest.append(new Option(group + " · " + title, id));
  boardDevice.append(new Option("All devices", "All"));
  for (const category of categories)
    boardDevice.append(categoryOption(category));
  boardTest.onchange = () => loadBoard();
  boardDevice.onchange = get("refresh").onclick = () =>
    loadBoard(selected.find((entry) => entry.id.startsWith("local-")));
  search.oninput = displayBoard;
  get("reset-compare").onclick = () => {
    selected = [];
    renderComparison();
    displayBoard();
  };
  get("close-community").onclick = () => {
    panel.close();
    if (hosted) sessionStorage.removeItem(storageKey);
  };
  panel.oncancel = () => {
    if (hosted) sessionStorage.removeItem(storageKey);
  };
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting) && !measuring()) {
      observer.disconnect();
      if (!requestVersion) loadBoard();
    }
  });
  observer.observe(get("rankings"));
  if (location.hash.startsWith("#compare=")) {
    guest = readComparison(location.hash);
    history.replaceState(null, "", location.pathname);
    if (guest) {
      boardTest.value = guest.workload;
      loadBoard();
      dialog("Shared benchmark");
      content.append(
        element(
          "p",
          workloads[guest.workload][1] +
            " · " +
            resultLabel(guest.workload, guest.median),
        ),
        element(
          "p",
          "This result came from a link. The score was recalculated locally from unverified measurements. Run the same test to compare your device.",
        ),
        button(
          "Run this test",
          () => {
            panel.close();
            prepare(guest.workload);
          },
          "primary",
        ),
        button("View comparison", () => {
          panel.close();
          get("rankings").scrollIntoView();
        }),
      );
    } else {
      dialog("Comparison unavailable");
      status(
        "The link is incomplete or uses an unsupported benchmark version.",
      );
    }
  }
  if (!hosted) return;
  let draft;
  try {
    if (location.hash.startsWith("#review=")) {
      const input = location.hash.slice(8);
      history.replaceState(null, "", location.pathname);
      if (input.length < 16000) draft = JSON.parse(decodeURIComponent(input));
    } else draft = JSON.parse(sessionStorage.getItem(storageKey));
    const emailReturn =
      new URLSearchParams(location.search).get("login") === "done";
    const oauthReturn = await (await login).finishOAuth();
    sessionStorage.removeItem(storageKey);
    await who();
    if (
      (location.hash === "#account" || emailReturn || oauthReturn) &&
      !draft
    ) {
      history.replaceState(null, "", location.pathname);
      await showAccount();
    }
    if (validDraft(draft)) {
      draft.include = Object.keys(draft.specs);
      if (account) review(draft);
      else signIn(draft);
    }
  } catch {
    if (draft) {
      dialog("Review result");
      status(
        "Unable to open your draft. Return to your results and try again.",
      );
    } else {
      signIn();
      status("Sign-in could not be completed. Please try again.");
    }
  }
}
