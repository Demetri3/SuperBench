import { service } from "./workloads.js";
const down = 2097152,
  up = 524288;
export function mbps(bytes, ms) {
  if (!(ms > 0) || !Number.isFinite(ms))
    throw Error("Network timer unavailable.");
  return (bytes * 8) / (ms * 1000);
}
export function summarize(samples, downloads, uploads) {
  const mid = (values) => {
    const sorted = [...values].sort((a, b) => a - b);
    return (
      (sorted[Math.floor((sorted.length - 1) / 2)] +
        sorted[Math.floor(sorted.length / 2)]) /
      2
    );
  };
  const latency = mid(samples);
  const jitter =
    samples.slice(1).reduce((sum, t, i) => sum + Math.abs(t - samples[i]), 0) /
    (samples.length - 1);
  const rate = mid(downloads),
    upload = mid(uploads);
  return {
    rate,
    latency,
    jitter,
    upload,
    samples,
    downloads,
    uploads,
    metrics: {
      Download: rate.toFixed(2) + " Mbps",
      Upload: upload.toFixed(2) + " Mbps",
      "HTTP latency": latency.toFixed(1) + " ms",
      Jitter: jitter.toFixed(1) + " ms",
      Endpoint: "SuperBench Community",
    },
  };
}
export async function network({ signal, progress }) {
  signal.throwIfAborted();
  const bytes = new Uint8Array(up);
  for (let i = 0; i < up; i += 65536)
    crypto.getRandomValues(bytes.subarray(i, i + 65536));
  let count = 0;
  async function probe(type, label) {
    signal.throwIfAborted();
    progress(count++ / 15, label);
    const abort = new AbortController();
    const cancel = () => abort.abort();
    signal.addEventListener("abort", cancel, { once: true });
    const timer = setTimeout(cancel, 20000);
    try {
      const url =
        service + "/api/network/" + type + "?n=" + crypto.randomUUID();
      const start = performance.now();
      const res = await fetch(url, {
        method: type === "upload" ? "POST" : "GET",
        body: type === "upload" ? bytes : undefined,
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: abort.signal,
      });
      if (!res.ok) throw Error("Network service unavailable.");
      const body = await res.arrayBuffer();
      const ms = performance.now() - start;
      if (
        type === "download"
          ? body.byteLength !== down
          : new TextDecoder().decode(body) !==
            (type === "upload" ? String(up) : "OK")
      )
        throw Error("Incomplete network transfer.");
      return ms;
    } catch (error) {
      signal.throwIfAborted();
      throw Error(
        "Network test interrupted. Check your connection and retry with this tab visible.",
      );
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
    }
  }
  await probe("ping", "Connecting to SuperBench");
  const samples = [],
    downloads = [],
    uploads = [];
  for (let i = 1; i <= 8; i++)
    samples.push(await probe("ping", "Latency · " + i + " / 8"));
  for (let i = 1; i <= 3; i++)
    downloads.push(
      mbps(down, await probe("download", "Download · " + i + " / 3")),
    );
  for (let i = 1; i <= 3; i++)
    uploads.push(mbps(up, await probe("upload", "Upload · " + i + " / 3")));
  return summarize(samples, downloads, uploads);
}
