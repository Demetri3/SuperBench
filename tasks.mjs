const middle = (values) => [...values].sort((a, b) => a - b)[1];
const delta = (start) => Math.max(0.001, performance.now() - start);

export function levels(threads) {
  return [1, 2, 4, 8, 16].filter((n) => n <= Math.max(2, threads || 2));
}

async function parallel(workers, signal) {
  signal.throwIfAborted();
  let stop, timer;
  try {
    const start = performance.now();
    const jobs = workers.map(
      (worker, i) =>
        new Promise((resolve, reject) => {
          worker.onerror = () =>
            reject(new Error("CPU worker unavailable. Reload and retry."));
          worker.onmessage = ({ data }) => resolve(data);
          worker.postMessage(i + 1);
        }),
    );
    const results = await Promise.race([
      Promise.all(jobs),
      new Promise((_, reject) => {
        stop = () => reject(signal.reason);
        signal.addEventListener("abort", stop, { once: true });
        timer = setTimeout(
          () => reject(new Error("CPU worker timed out.")),
          15000,
        );
      }),
    ]);
    const ms = delta(start);
    if (results.some((row) => !Number.isInteger(row.value) || !(row.count > 0)))
      throw new Error("Invalid CPU sample.");
    return results.reduce((sum, row) => sum + row.count, 0) / ms / 1000;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", stop);
  }
}

export async function multi({ signal, progress }) {
  const counts = levels(navigator.hardwareConcurrency);
  const metrics = {},
    samples = [],
    workers = [];
  try {
    for (const n of counts) {
      signal.throwIfAborted();
      while (workers.length < n)
        workers.push(
          new Worker(new URL("./tasks-worker.mjs", import.meta.url), {
            type: "module",
          }),
        );
      const runs = [];
      for (let i = 0; i < 4; i++) {
        progress(
          (samples.length + i / 4) / counts.length,
          n +
            " worker" +
            (n === 1 ? "" : "s") +
            " · " +
            (i ? "pass " + i : "warm-up"),
        );
        const rate = await parallel(workers, signal);
        if (i) runs.push(rate);
      }
      samples.push(middle(runs));
      metrics[n + (n === 1 ? " worker" : " workers")] =
        middle(runs).toFixed(1) + " Mops/s";
    }
  } finally {
    for (const worker of workers) worker.terminate();
  }
  const single = samples[0],
    rate = Math.max(...samples.slice(1));
  const best = counts[samples.indexOf(rate, 1)];
  metrics["Peak parallel"] = best + " workers";
  metrics["Speedup"] = (rate / single).toFixed(2) + "×";
  metrics["Efficiency at peak"] =
    ((100 * rate) / single / best).toFixed(1) + "%";
  return { rate, single, samples, metrics };
}

export async function compression({ signal, progress }) {
  if (!globalThis.CompressionStream || !globalThis.DecompressionStream)
    throw new Error("This browser needs gzip stream support for SB2.");
  const data = new TextEncoder().encode(
    Array.from(
      { length: 32768 },
      (_, i) =>
        JSON.stringify({
          run: i,
          device: "System " + (i % 101),
          score: (i * 7919) % 23001,
        }) + "\n",
    ).join(""),
  );
  const blob = new Blob([data]),
    samples = [];
  for (let i = 0; i < 4; i++) {
    signal.throwIfAborted();
    progress(i / 4, i ? "Gzip · pass " + i : "Gzip · warm-up");
    const start = performance.now();
    const compressed = await new Response(
      blob.stream().pipeThrough(new CompressionStream("gzip"), { signal }),
    ).blob();
    const ms = delta(start);
    const copy = new Uint8Array(
      await new Response(
        compressed
          .stream()
          .pipeThrough(new DecompressionStream("gzip"), { signal }),
      ).arrayBuffer(),
    );
    if (
      copy.length !== data.length ||
      !data.every((byte, j) => byte === copy[j])
    )
      throw new Error("Gzip verification failed.");
    if (i) samples.push(data.length / ms / 1000);
  }
  return {
    rate: middle(samples),
    samples,
    metrics: {
      "Gzip input": middle(samples).toFixed(1) + " MB/s",
      "Round trip": "Verified",
    },
  };
}

export async function web({ signal, progress, stage }) {
  const records = Array.from({ length: 4000 }, (_, i) => ({
    name: "System " + (i + 1),
    points: (i * 7919) % 23001,
  }));
  const root = document.createElement("div");
  root.style.cssText =
    "contain:strict;width:280px;height:180px;overflow:hidden;font:12px/20px monospace;margin:auto;color:#d5f3fc;background:#0a1627;padding:8px;box-sizing:border-box";
  const title = document.createElement("div"),
    editor = document.createElement("textarea"),
    chart = document.createElement("div");
  editor.style.cssText="height:24px;width:100%;font:inherit;resize:none";
  editor.setAttribute("tabindex","-1");
  editor.readOnly=true;
  root.append(title, editor, chart);
  stage.append(root);
  const samples = [];
  try {
    for (let pass = 0; pass < 4; pass++) {
      let elapsed = 0;
      for (let i = 0; i < 60; i++) {
        if (i % 10 === 0) {
          signal.throwIfAborted();
          progress(
            (pass + i / 60) / 4,
            pass ? "Search & chart · pass " + pass : "Search & chart · warm-up",
          );
          await new Promise((resolve) => setTimeout(resolve, 16));
          signal.throwIfAborted();
        }
        const start = performance.now();
        const query = String(i % 10);
        const rows = records
          .filter((row) => row.name.includes(query))
          .sort((a, b) => b.points - a.points);
        title.textContent =
          "Search “" + query + "” · " + rows.length + " matches";
        editor.value = "Best device in the current selection";
        editor.setRangeText(rows[0].name, 0, 11);
        chart.replaceChildren(
          ...rows.slice(0, 100).map(({ name, points }) => {
            const line = document.createElement("div");
            line.style.cssText =
              "width:" +
              points / 230 +
              "%;background:#0c535e;margin-top:2px;white-space:nowrap";
            line.textContent = name + " · " + points;
            return line;
          }),
        );
        if (chart.offsetHeight === 0)
          throw new Error("Keep the test panel visible during SB Web.");
        elapsed += delta(start);
      }
      if (pass) samples.push(60000 / elapsed);
    }
  } finally {
    root.remove();
  }
  const rate = middle(samples);
  return {
    rate,
    samples,
    metrics: {
      "Search + layout": rate.toFixed(1) + " updates/s",
      "Per update": (1000 / rate).toFixed(2) + " ms",
      Dataset: "4,000 devices",
    },
  };
}

export async function ai(context) {
  return (await import("./tasks-model.mjs")).infer(context);
}
