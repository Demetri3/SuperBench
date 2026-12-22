import assert from "node:assert/strict";
import { test } from "node:test";
import { frameStats, gaming } from "./graphics.mjs";

test("Neon Pass uses mean draw time and the slowest ceil(1%) draws", () => {
  const frames = [...Array(118).fill(10), 40, 60];
  const { rate, metrics, samples } = frameStats(frames);
  assert.equal(rate, 120000 / 1280);
  assert.equal(metrics["1% low"], "20.0 FPS");
  assert.deepEqual(samples, frames);
});

test("stability compares worst and best windows regardless of chronological order", () => {
  const windows = [80, 54, 90, 72];
  const { metrics, samples } = frameStats([10, 20, 15, 11], windows);
  assert.equal(metrics.Stability, "60.0%");
  assert.equal(metrics["Performance loss"], "40.0%");
  assert.deepEqual(samples, windows);
});

test("invalid captures, presets and pre-cancelled runs never produce a score", async () => {
  for (const values of [[], [0], [10, Infinity], [10, -1], [NaN]]) {
    assert.throws(() => frameStats(values));
  }
  for (const options of [{ width: 800 }, { minutes: 1 }, { backend: "fake" }]) {
    await assert.rejects(gaming(options), /Invalid graphics preset/);
  }
  await assert.rejects(gaming({ signal: AbortSignal.abort() }), {
    name: "AbortError",
  });
});
