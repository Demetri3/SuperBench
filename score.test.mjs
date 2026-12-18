import test from "node:test";
import assert from "node:assert/strict";
import { workloads } from "./workloads.js";
import {
  BASELINES,
  SUITE,
  SCORE_VERSION,
  points,
  composite,
  unpack,
  quality,
} from "./score.js";

function run(cpu = 1, copy = 1, graphics = 1) {
  return SUITE.map((workload, i) => {
    const median = BASELINES[workload] * [cpu, copy, graphics][i];
    return { workload, median, passes: [median * 1.05, median * 0.95, median] };
  });
}

test("SB1 fixes one scale per available version of each workload", () => {
  assert.equal(SCORE_VERSION, "SB1");
  assert.deepEqual(SUITE, ["cpu-int-v1", "mem-copy-v1", "gpu-webgl-v1"]);
  const single = Object.keys(workloads).filter(
    (id) => id !== "sb1" && id !== "core1",
  );
  assert.deepEqual(Object.keys(BASELINES).sort(), single.sort());
  for (const [id, rate] of Object.entries(BASELINES)) {
    assert.equal(points(id, rate), 1000);
    assert.equal(points(id, rate * 0.5), 500);
    assert.equal(points(id, rate * 12), 12000);
  }
  assert.equal(points("cpu-int-v1", 500), 1000);
  assert.equal(points("mem-copy-v1", 10), 1000);
  assert.equal(points("gpu-webgl-v1", 250), 1000);
  assert.equal(points("sb1", 1412), 1412);
});

test("reject unknown workload versions, non-numbers and invalid rates", () => {
  for (const id of ["cpu-int-v2", "toString", "__proto__", ["cpu-int-v1"]])
    assert.equal(points(id, 100), null);
  for (const value of [0, -1, Infinity, NaN, null, "100", Number.MAX_VALUE])
    assert.equal(points("cpu-int-v1", value), null);
});

test("give equal geometric weight to all three ratios and round only once", () => {
  assert.equal(composite(run()), 1000);
  assert.equal(composite(run(2, 2, 2)), 2000);
  assert.equal(composite(run(2, 1, 0.5)), 1000);
  assert.equal(composite(run(1, 8, 1)), 2000);
  assert.equal(composite(run(1.043, 0.777777, 1.12331)), 969);
  assert.equal(composite(run(1.25, 0.8, 1).reverse()), 1000);
});

test("a slow outlier changes spread, not the median or the index", () => {
  const samples = run();
  const original = samples[0].passes;
  original[1] = 1;
  assert.equal(composite(samples), 1000);
  assert.deepEqual(original, [525, 1, 500]);
});

test("reject incomplete or duplicate suites, version mixing and corrupt passes", () => {
  const [cpu, memory, gpu] = run();
  for (const samples of [
    undefined,
    [cpu, memory],
    [cpu, memory, cpu],
    [cpu, memory, gpu, gpu],
    [cpu, memory, { ...gpu, workload: "gpu-webgpu-v1" }],
    [cpu, memory, { ...gpu, median: 10000 }],
    ...[
      undefined,
      [250],
      [250, 250, 250, 250],
      [250, , 250],
      [0, 250, 250],
      [250, Infinity, 250],
      ["250", 250, 250],
    ].map((passes) => [cpu, memory, { ...gpu, passes }]),
  ])
    assert.equal(composite(samples), null);
});

test("round-trip the exact suite rates and check spread within each unit", () => {
  const nine = [500, 495, 520, 9, 10, 11, 240, 255, 250];
  const samples = unpack(nine);
  assert.deepEqual(
    samples.map((sample) => sample.median),
    [500, 10, 250],
  );
  assert.deepEqual(
    samples.flatMap((sample) => sample.passes),
    nine,
  );
  assert.equal(composite(samples), 1000);
  assert.equal(quality("sb1", nine), 0.2);
  assert.equal(quality("cpu-int-v1", nine.slice(0, 3)), 0.05);
  nine[6] = 200;
  assert.equal(quality("sb1", nine), 0.22);
});

test("malformed or incomplete pass lists are never eligible for ranking", () => {
  for (const input of [null, [1], Array(9), Array(9).fill(1.1e10)]) {
    assert.deepEqual(unpack(input), []);
    assert.equal(quality("sb1", input), Infinity);
    assert.equal(quality("cpu-int-v1", input), Infinity);
  }
  assert.equal(quality("future-version", [1, 1, 1]), Infinity);
});

test("Core uses exactly two complete groups and never ranks as SB1", () => {
  const six = [2000, 2000, 2000, 10, 10, 10];
  assert.equal(composite(unpack(six, "core1"), "core1"), 2000);
  assert.equal(composite(unpack(six, "core1")), null);
  assert.equal(quality("core1", six), 0);
  assert.equal(quality("core1", six.with(5, 14)), 0.4);
  assert.equal(quality("core1", six.concat(1, 2, 3)), Infinity);
  assert.equal(points("core1", 2000), 2000);
});

test("comparison links are recalculated, bounded and stripped of metadata", async () => {
  const { readComparison } = await import("./score.js");
  const link = (data) => "#compare=" + encodeURIComponent(JSON.stringify(data));
  assert.deepEqual(
    readComparison(
      link(["core1", [500, 500, 500, 10, 10, 10], { score: 9999 }]),
    ),
    { workload: "core1", passes: [500, 500, 500, 10, 10, 10], median: 1000 },
  );
  assert.equal(readComparison(link(["cpu-int-v1", [3, 2, 4]])).median, 3);
  for (const value of [
    link(["sb1", [1, 2, 3]]),
    link(["constructor", [1, 2, 3]]),
    "#compare=%xx",
    "#compare=" + "a".repeat(1000),
    "#review=123",
  ])
    assert.equal(readComparison(value), null);
});
