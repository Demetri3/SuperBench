import { components } from "./sb2.mjs";
function append(parent, tag, text, cls = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = cls;
  parent.append(el);
  return el;
}
export function showCalibration(data, category) {
  const root = document.getElementById("calibration");
  root.replaceChildren();
  root.hidden = !data;
  if (!data) return;
  append(
    root,
    "h3",
    "SB2 calibration · " + (category === "All" ? "All devices" : category),
  );
  append(
    root,
    "p",
    data.count
      ? data.count +
          (data.count===1?" contributor":" contributors")+" · Median component rates from each account’s latest public run in this class. Up to 500 recent accounts. Hardware search only filters the leaderboard."
      : "No published samples yet for this group. Complete SB2 Ranked and review your result to contribute.",
  );
  if (data.count) {
    const grid = append(root, "div", "", "cal-rates");
    for (const [key, [title, baseline, , unit]] of Object.entries(components)) {
      const card = append(grid, "div", "");
      append(card, "small", title);
      append(
        card,
        "strong",
        data.rates[key].toLocaleString(undefined, {
          maximumFractionDigits: 2,
        }) +
          " " +
          unit,
      );
      append(card, "small", "Reference " + baseline + " " + unit);
    }
    append(
      root,
      "p",
      "Self-reported sample. These medians do not change the fixed scoring scale.",
    );
  }
  const button = append(
    root,
    "button",
    "Download aggregate JSON",
    "text-action",
  );
  button.disabled = !data.count;
  button.onclick = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            {
              revision: "sb2-preview-1-ranked",
              category,
              generated_at: new Date().toISOString(),
              ...data,
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    link.download = "sb2-calibration.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
}
export function initReference() {
  const details = document.getElementById("published-data");
  const panel = document.getElementById("reference-panel");
  details.ontoggle = async () => {
    if (!details.open || panel.childElementCount) return;
    panel.textContent = "Loading measurements…";
    try {
      const response = await fetch("./reference.json");
      if (!response.ok) throw Error();
      const data = await response.json();
      panel.replaceChildren();
      append(panel, "p", data.note);
      const select = append(panel, "select", "");
      select.setAttribute("aria-label", "Reference device class");
      for (const category of [
        "All",
        ...new Set(data.rows.map((r) => r.category)),
      ])
        select.add(
          new Option(category === "All" ? "All devices" : category, category),
        );
      const body = append(panel, "div", "");
      const format = () => {
        body.replaceChildren();
        const rows = data.rows
          .filter((r) => select.value === "All" || r.category === select.value)
          .sort((a, b) => b.score - a.score);
        append(
          body,
          "p",
          rows.length +
            " devices · " +
            data.publisher +
            " · " +
            data.benchmark +
            " · " +
            data.unit +
            " · Higher is faster",
        );
        for (const r of rows) {
          const item = append(body, "div", "", "ref-row");
          const name = append(item, "div", "");
          append(name, "strong", r.device);
          append(name, "small", r.browser);
          const bar = append(item, "div", "", "ref-gauge");
          append(bar, "i", "").style.width =
            (r.score / rows[0].score) * 100 + "%";
          append(item, "strong", String(r.score));
          const link = append(item, "a", "Source ↗");
          link.href = r.source;
          link.rel = "noopener noreferrer";
          link.target = "_blank";
          const date = append(name, r.review ? "a" : "small", r.published);
          if (r.review) {
            date.href = r.review;
            date.target = "_blank";
            date.rel = "noopener noreferrer";
          }
        }
      };
      select.onchange = format;
      format();
    } catch {
      panel.textContent =
        "Unable to load the reference table. Reopen to retry.";
    }
  };
}
