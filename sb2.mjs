// The revision identifies both the workload protocol and its fixed scale.
export const revision = "sb2-preview-1";
export const components = {
  single: ["Single worker", 500, 15, "Mops/s"],
  multi: ["Parallel CPU", 2000, 20, "Mops/s"],
  gaming: ["3D rendering", 120, 25, "FPS"],
  memory: ["Memory copy", 10, 15, "GB/s"],
  web: ["Web apps", 200, 15, "updates/s"],
  compression: ["Compression", 50, 10, "MB/s"],
};
export function sb2(rates) {
  let sum = 0;
  for (const [id, [, reference, weight]] of Object.entries(components)) {
    if (!Number.isFinite(rates?.[id]) || rates[id] <= 0) return null;
    sum += weight * Math.log(rates[id] / reference);
  }
  const result = Math.round(10000 * Math.exp(sum / 100));
  return Number.isSafeInteger(result) && result > 0 ? result : null;
}
