import { components, sb2 } from "./sb2.mjs";
export const rankedId = "sb2-preview-1-ranked";
export function rankedPasses(runs) {
  return Object.keys(components).flatMap((key) => runs.map((r) => r[key]));
}
export function rankedSummary(passes) {
  const keys = Object.keys(components);
  if (
    !Array.isArray(passes) ||
    passes.length !== keys.length * 3 ||
    ![...passes].every((n) => Number.isFinite(n) && n > 0 && n <= 1e10)
  )
    return null;
  const rates = {};
  let spread = 0;
  keys.forEach((key, i) => {
    const [lo, mid, hi] = passes.slice(3 * i, 3 * i + 3).sort((a, b) => a - b);
    rates[key] = mid;
    spread = Math.max(spread, (hi - lo) / mid);
  });
  const score = sb2(rates);
  return score ? { score, spread, rates } : null;
}
