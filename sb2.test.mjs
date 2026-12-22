import test from "node:test";
import assert from "node:assert/strict";
import { sb2 } from "./sb2.mjs";
const reference = {
  single: 500,
  multi: 2000,
  gaming: 120,
  memory: 10,
  web: 200,
  compression: 50,
};
test("SB2 measures six rates on its own 10,000 point scale", () => {
  assert.equal(sb2(reference), 10000);
  assert.equal(sb2({ ...reference, gaming: 240 }), 11892);
  assert.equal(sb2({ ...reference, multi: 4000 }), 11487);
  assert.equal(sb2({ ...reference, compression: 100 }), 10718);
  assert.equal(sb2({ ...reference, ai: 1, threads: 64 }), 10000);
});
test("SB2 withholds a score when any measurement is missing or invalid", () => {
  for (const key of Object.keys(reference))
    for (const bad of [0, -1, Infinity, NaN, undefined, "123"])
      assert.equal(sb2({ ...reference, [key]: bad }), null);
});
