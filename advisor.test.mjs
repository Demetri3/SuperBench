import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPlan,
  frameStats,
  platforms,
  detectPlatform,
} from "./guidance.js";
import { games, assess } from "./games.js";

const entry = (value, source = "User-entered") => ({ value, source });
const device = {
  os: entry("Windows 11"),
  cpu: entry("AMD Ryzen 5 3600"),
  gpu: entry("NVIDIA GeForce RTX 2060"),
  ram: entry("16 GB"),
  refresh: entry("144 Hz"),
};
const answers = {
  os: "win11",
  device: "laptop",
  app: "game",
  clue: "cpu",
  symptom: "periodic",
  sync: "vrr",
  target: 144,
  stability: "stable",
};
test("Calculate slow-tail mean, nearest-rank P99 and budget misses", () => {
  const raw = [...Array(198).fill(10), 20, 60].join("\n");
  const stats = frameStats(raw, 60);
  assert.equal(stats.low, 25);
  assert.equal(stats.p99, 10);
  assert.equal(stats.over, 1);
  assert.equal(stats.average, 200000 / 2060);
  assert.equal(frameStats(raw + ",40", 0).tail, 3);
});
test("Reject short, oversized and malformed captures", () => {
  for (const raw of [
    "",
    "20",
    "1 ".repeat(60001),
    ...["-1", "0", "bad", "NaN", "1e8", "999999"].map(
      (x) => "10 ".repeat(100) + x,
    ),
  ])
    assert.throws(() => frameStats(raw, 60));
});
test("Recognize OS families without guessing a Windows release", () => {
  for (const [os, expected] of [
    ["Win11", "win11"],
    ["Windows", ""],
    ["Mac OS X", "mac"],
    ["Ubuntu 24.04", "linux"],
    ["iPhone OS", "ios"],
    ["Android", "android"],
  ])
    assert.equal(detectPlatform(os), expected);
});
test("Crash and shutdown guidance excludes tuning and benchmark loops on each OS", () => {
  for (const os of Object.keys(platforms))
    for (const stability of ["shutdown", "crash"]) {
      const plan = buildPlan({ ...answers, os, stability }, device);
      assert(plan.safety);
      assert(plan.steps[0].verify.includes(platforms[os][3]));
      assert(!plan.budget);
      assert.equal(plan.steps.length, 2);
    }
});
test("Workload and OS affect steps", () => {
  const win = JSON.stringify(buildPlan(answers, device));
  assert.match(win, /Ryzen 5 3600/);
  assert.match(win, /141 FPS/);
  assert.match(win, /Graphics/);
  const mac = JSON.stringify(
    buildPlan({ ...answers, os: "mac", app: "video", clue: "memory" }, device),
  );
  assert.match(mac, /Memory Pressure/);
  assert.match(mac, /timeline/);
  assert.doesNotMatch(mac, /Task Manager/);
  const linux = JSON.stringify(
    buildPlan({ ...answers, os: "linux", stability: "update" }),
  );
  assert.match(linux, /Proton/);
  assert.match(linux, /Mesa/);
});
test("Estimated refresh rates do not set concrete limits", () => {
  const plan = buildPlan(answers, { refresh: entry("144 Hz", "Estimated") });
  assert.doesNotMatch(JSON.stringify(plan), /141 FPS/);
});
test("Every listed publisher tier resolves, including alternate CPU and GPU entries", () => {
  for (const game of games)
    game.tiers.forEach((tier, i) => {
      for (const cpu of tier.cpu)
        for (const gpu of tier.gpu)
          assert.equal(
            assess(game, {
              ...device,
              cpu: entry(cpu),
              gpu: entry(gpu),
              ram: entry(String(tier.ram)),
            }).matched,
            i,
          );
    });
});
test("Reject guessed matches and check tier limits", () => {
  const match = (input) => assess(games[0], { ...device, ...input }).matched;
  assert.equal(match({}), 1);
  assert.equal(match({ ram: entry("8 GB") }), 0);
  assert.equal(assess(games[0], device, "laptop").matched, -1);
  assert.equal(assess(games[0], {}).matched, -1);
  for (const input of [
    { ram: entry("≈ 16 GB", "Estimated") },
    { gpu: entry("RTX 2060 Super") },
    { gpu: entry("RTX 2060", "Browser-reported") },
    { gpu: entry("RTX 2060 Laptop GPU") },
    { cpu: entry("Ryzen 5 3600X") },
    { os: entry("Windows 10 32-bit") },
    { os: entry("Linux") },
    { ram: entry("4 GB") },
  ])
    assert.equal(match(input), -1);
});
