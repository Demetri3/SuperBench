import { median, spread } from "./workloads.js";

// These are fixed scale factors in each workload's own units, never population
// estimates. Changing the suite, weights or a baseline requires a new revision.
export const SCORE_VERSION = "SB1";
export const SUITE = Object.freeze([
  "cpu-int-v1",
  "mem-copy-v1",
  "gpu-webgl-v1",
]);
export const CORE = Object.freeze(SUITE.slice(0, 2));
export const suiteFor = (id) =>
  id === "sb1" ? SUITE : id === "core1" ? CORE : null;
export const BASELINES = Object.freeze({
  "cpu-int-v1": 500,
  "cpu-wasm-v1": 500,
  "cpu-multi-v1": 200,
  "gpu-webgl-v1": 250,
  "gpu-webgpu-v1": 25000,
  "mem-copy-v1": 10,
  "mem-stream-v1": 4,
  "mem-random-v1": 100,
});

// Same measurement validity limits as SuperBench Community.
function validPasses(passes, size) {
  return (
    Array.isArray(passes) &&
    passes.length === size &&
    [...passes].every(
      (rate) => Number.isFinite(rate) && rate > 0 && rate <= 1e10,
    )
  );
}

function roundPoints(ratio) {
  const result = Math.round(1000 * ratio);
  return Number.isSafeInteger(result) ? result : null;
}

// Use raw throughput for ranking, ties and percentage differences.
export function points(id, rawRate) {
  if (!Number.isFinite(rawRate) || rawRate <= 0) return null;
  if (suiteFor(id)) return Number.isSafeInteger(rawRate) ? rawRate : null;
  if (typeof id !== "string" || !Object.hasOwn(BASELINES, id)) return null;
  return roundPoints(rawRate / BASELINES[id]);
}

// Wire format is always three consecutive rates per workload, in SUITE order.
export function unpack(passes, id = "sb1") {
  const suite = suiteFor(id);
  if (!suite || !validPasses(passes, suite.length * 3)) return [];
  return suite.map((workload, index) => {
    const rates = passes.slice(index * 3, index * 3 + 3);
    return { workload, passes: rates, median: median(rates) };
  });
}

// Never mix different measurement units when checking the 20% spread limit.
export function quality(id, passes) {
  if (suiteFor(id)) {
    const samples = unpack(passes, id);
    return samples.length
      ? Math.max(...samples.map((sample) => spread(sample.passes)))
      : Infinity;
  }
  return typeof id === "string" &&
    Object.hasOwn(BASELINES, id) &&
    validPasses(passes, 3)
    ? spread(passes)
    : Infinity;
}

// Supply only the measurements from one run. Never substitute a missing test,
// combine personal bests across runs or round individual ratios before mixing.
export function composite(samples, id = "sb1") {
  const suite = suiteFor(id);
  if (!suite || !Array.isArray(samples) || samples.length !== suite.length)
    return null;
  let product = 1;
  for (const id of suite) {
    const sample = samples.find((item) => item?.workload === id);
    const passes = sample?.passes;
    if (!validPasses(passes, 3)) return null;
    const rate = median(passes);
    if (rate !== sample.median) return null;
    product *= rate / BASELINES[id];
  }
  return roundPoints(id === "sb1" ? Math.cbrt(product) : Math.sqrt(product));
}

// A comparison link is untrusted input. Recompute its score from a fixed
// version and rates. Never accept a handle, specs, rank or declared score.
export function readComparison(fragment) {
  if (
    typeof fragment !== "string" ||
    !fragment.startsWith("#compare=") ||
    fragment.length > 900
  )
    return null;
  try {
    const [id, passes] = JSON.parse(decodeURIComponent(fragment.slice(9)));
    if (typeof id !== "string" || !Number.isFinite(quality(id, passes)))
      return null;
    const raw = suiteFor(id)
      ? composite(unpack(passes, id), id)
      : median(passes);
    if (!points(id, raw)) return null;
    return { workload: id, passes, median: raw };
  } catch {
    return null;
  }
}
