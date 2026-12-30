import test from "node:test";
import assert from "node:assert/strict";
import { historyPoint, seriesFor, recentSB2 } from "./history.mjs";

const point = {
  workload: "gaming",
  revision: "sb2-preview-1",
  config: { backend: "WebGPU", width: 640, minutes: 0 },
  unit: "FPS",
  value: 100,
  measured_at: "2026-01-01T10:00:00.000Z",
};
test("saved history contains only summary fields and explicit settings", () => {
  const safe = historyPoint({
    ...point,
    name: "User",
    profile: {},
    parts: {},
    config: { ...point.config, gpu: "Unknown GPU" },
  });
  assert.deepEqual(safe, point);
  for (const invalid of [
    null,
    { value: 0 },
    { value: Infinity },
    { measured_at: "?" },
    { config: null },
    { revision: "" },
    { workload: "__proto__" },
  ])
    assert.equal(
      historyPoint(invalid === null ? null : { ...point, ...invalid }),
      null,
    );
});

test("each trend uses only matching revisions, units, graphics APIs, resolutions and durations", () => {
  const newer = { ...point, measured_at: "2026-01-02T10:00:00Z", value: 200 };
  const other = [
    { revision: "sb2-preview-2" },
    { unit: "ms" },
    { workload: "multi" },
    ...[{ backend: "WebGL 2" }, { width: 1280 }, { minutes: 5 }].map((c) => ({
      config: { ...point.config, ...c },
    })),
  ];
  const runs = [newer, ...other.map((d) => ({ ...point, ...d })), point];
  assert.deepEqual(seriesFor(runs, point), [point, newer]);
  assert.deepEqual(seriesFor(runs, point, 1), [newer]);
});

test("SB1, Core, SB2 and ranked SB2 series remain independent", () => {
  const rows = ["sb1", "core1", "sb2", "sb2-ranked"].map((workload) =>
    historyPoint({ ...point, workload, unit: "points", config: {} }),
  );
  assert.ok(rows.every(Boolean));
  for (const row of rows) assert.deepEqual(seriesFor(rows, row), [row]);
});

test("homepage compares the latest local SB2 series and respects the selected range", () => {
  const local = { ...point, workload: "sb2", unit: "SB2 points" };
  const ranked = {
    ...local,
    workload: "sb2-ranked",
    measured_at: "2026-01-08T10:00:00Z",
  };
  assert.deepEqual(recentSB2([point, ranked], 30), []);
  const later = { ...local, value: 124, measured_at: "2026-01-04T10:00:00Z" };
  const changed = {
    ...local,
    revision: "old",
    measured_at: "2026-01-02T10:00:00Z",
  };
  const data = [ranked, later, changed, local, point];
  assert.deepEqual(recentSB2(data, 30), [local, later]);
  assert.deepEqual(recentSB2(data, 1), [later]);
});
