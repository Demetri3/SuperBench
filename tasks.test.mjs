import test from "node:test";
import assert from "node:assert/strict";
import { levels, compression } from "./tasks.mjs";
import { mix } from "./tasks-worker.mjs";
import { corpus, cpuModel } from "./tasks-model.mjs";

test("CPU scaling has a minimum 2-worker comparison and a 16-worker ceiling", () => {
  assert.deepEqual(levels(1), [1, 2]);
  assert.deepEqual(levels(6), [1, 2, 4]);
  assert.deepEqual(levels(32), [1, 2, 4, 8, 16]);
  assert.equal(mix(1, 100000), -903667852);
});

test("The Wasm classifier recognizes noisy digits and empty cells", async () => {
  const predict = await cpuModel(corpus());
  assert.deepEqual(
    [...predict()],
    Array.from({ length: 1024 }, (_, i) => i % 11),
  );
});

test("Compression returns median input throughput after verified decode", async () => {
  const { samples, rate } = await compression({
    signal: new AbortController().signal,
    progress() {},
  });
  assert.equal(samples.length, 3);
  assert.ok(samples.every((v) => v > 0 && Number.isFinite(v)));
  assert.equal(rate, samples.sort((a, b) => a - b)[1]);
});

import { embed } from "./tasks-text.mjs";
test("the local text model places related phrases closer than unrelated hardware terms", () => {
  const query = embed("graphics gpu");
  const similarity = (phrase) =>
    embed(phrase).reduce((s, x, i) => s + x * query[i], 0);
  assert.ok(similarity("frame shader") > similarity("battery power"));
  assert.ok(Math.abs(Math.hypot(...query) - 1) < 0.00001);
});
