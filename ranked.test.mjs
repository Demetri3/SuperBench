import { test } from "node:test";
import assert from "node:assert/strict";
import { rankedSummary, rankedPasses } from "./ranked.mjs";
const rates = {
  single: 500,
  multi: 2000,
  gaming: 120,
  memory: 10,
  web: 200,
  compression: 50,
};
test("ranked SB2 combines three runs component by component", () => {
  const passes = rankedPasses([
    rates,
    { ...rates, memory: 11 },
    { ...rates, gaming: 110 },
  ]);
  assert.equal(rankedSummary(passes).score, 10000);
  assert.equal(rankedSummary(passes).spread, 0.1);
  assert.equal(rankedSummary(passes.slice(1)), null);
  for (const n of [0, -1, Infinity, NaN, "1", null, 1e11])
    assert.equal(rankedSummary([n, ...passes.slice(1)]), null);
});
