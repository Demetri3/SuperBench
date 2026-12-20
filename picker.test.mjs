import test from "node:test";
import assert from "node:assert/strict";
import { choices } from "./picker.js";
import { suggestions } from "./games.js";

test("CPU and GPU results preserve the game checker's canonical model names", () => {
  for (const key of ["cpu", "gpu"]) assert.deepEqual(choices(key), suggestions(key));
  assert.deepEqual(choices("cpu", "Intel Core i7 10700k"), ["i7-10700K"]);
  assert.deepEqual(choices("gpu", "5700xt"), ["RX 5700 XT"]);
  assert.deepEqual(choices("gpu", "AMD Radeon 5700 xt"), ["RX 5700 XT"]);
});
test("brand filters exclude other models and unknown values stay custom", () => {
  assert.deepEqual(choices("cpu", "2700x", "Intel"), []);
  assert.deepEqual(choices("gpu", "RTX", "AMD"), []);
  assert.deepEqual(choices("gpu", "geforce 4070ti", "NVIDIA"), ["RTX 4070 Ti"]);
  assert.deepEqual(choices("gpu", "Arc", "Intel"), ["Arc A310", "Arc A770"]);
  assert.deepEqual(choices("cpu", "unspecified processor"), []);
});
test("common mobile specs can be searched without spacing or special symbols", () => {
  assert.deepEqual(choices("display", "1080x2400"), ["1080 × 2400"]);
  assert.deepEqual(choices("ram", "12gb"), ["12 GB"]);
  assert.deepEqual(choices("refresh", "120hz"), ["120 Hz"]);
  assert.deepEqual(choices("os", "ipados"), ["iPadOS"]);
});
