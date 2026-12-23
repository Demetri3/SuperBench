import test from "node:test";
import assert from "node:assert/strict";
import { summarize, mbps, network } from "./network.mjs";
test("network uses median rates and chronological jitter", () => {
  assert.equal(mbps(125000, 100), 10);
  const r = summarize([20, 10, 30, 20], [100, 90, 300], [10, 20, 11]);
  assert.equal(r.rate, 100);
  assert.equal(r.latency, 20);
  assert.equal(r.upload, 11);
  assert.equal(r.jitter, 40 / 3);
  assert.throws(() => mbps(100, 0));
});
test("cancel before dispatch sends no data", async () => {
  await assert.rejects(
    network({ signal: AbortSignal.abort(), progress() {} }),
    { name: "AbortError" },
  );
});
