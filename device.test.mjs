import test from "node:test";
import assert from "node:assert/strict";
import { scanDevice } from "./device.js";
import { fields, categories } from "./workloads.js";

test("Android uses optional model and OS hints, never the raw UA or a guessed CPU", async () => {
  let requested;
  const { category, specs } = await scanDevice({
    navigator: {
      userAgent: "Linux; Android 10; K Chrome/145.0.0.0 Mobile Safari/537.36",
      userAgentData: {
        platform: "Android",
        mobile: true,
        async getHighEntropyValues(keys) {
          requested = keys;
          return { model: "CPH2513", platformVersion: "16.0.0" };
        },
      },
      hardwareConcurrency: 8,
      deviceMemory: 4,
    },
    screen: { width: 412, height: 915 },
  });
  assert.deepEqual(requested, ["model", "platformVersion"]);
  assert.equal(category, "Smartphone");
  assert.equal(specs.os.value, "Android 16");
  assert.equal(specs.model.value, "CPH2513");
  assert.equal(specs.browser.value, "Chrome 145");
  assert.equal(specs.threads.value, "8");
  assert.deepEqual(specs.ram, { value: "≈ 4 GiB", source: "Estimated" });
  assert.equal(specs.display.value, "412 × 915 CSS px");
  assert.equal(specs.cpu, undefined);
  assert.ok(Object.keys(specs).every((key) => Object.hasOwn(fields, key)));
});

test("identify phone, tablet, desktop and browser variants with no client hints", async () => {
  for (const [userAgent, maxTouchPoints, category, os, browser] of [
    [
      "iPhone; CPU iPhone OS 18 CriOS/141.1 Mobile Safari/605",
      5,
      "Smartphone",
      "iOS",
      "Chrome 141",
    ],
    [
      "iPhone; CPU iPhone OS 18 FxiOS/135.0 Mobile Safari/606",
      5,
      "Smartphone",
      "iOS",
      "Firefox 135",
    ],
    [
      "Macintosh; Intel Mac OS X 10_15 Version/18.2 Safari/605",
      5,
      "Tablet",
      "iPadOS",
      "Safari 18",
    ],
    [
      "Macintosh; Intel Mac OS X 10_15 Version/18.2 Safari/605",
      0,
      "Desktop PC",
      "macOS",
      "Safari 18",
    ],
    [
      "Linux; Android 10; K SamsungBrowser/26.0 Chrome/137.0 Safari/537",
      5,
      "Tablet",
      "Android",
      "Samsung Internet 26",
    ],
    [
      "Windows NT 10.0 Chrome/137.0 Edg/137.0",
      10,
      "Desktop PC",
      "Windows",
      "Edge 137",
    ],
    [
      "X11; CrOS x86_64 Chrome/139.0",
      0,
      "Desktop PC",
      "ChromeOS",
      "Chrome 139",
    ],
    [
      "X11; Linux x86_64 Firefox/150.0",
      0,
      "Desktop PC",
      "Linux",
      "Firefox 150",
    ],
  ]) {
    const result = await scanDevice({
      navigator: { userAgent, maxTouchPoints },
    });
    assert.ok(categories.includes(result.category));
    assert.equal(result.category, category);
    assert.equal(result.specs.os.value, os);
    assert.equal(result.specs.browser.value, browser);
  }
});

test("Windows versions come only from the platform hint", async () => {
  for (const [hint, expected] of [
    ["10.0.0", "Windows 10"],
    ["13.0.0", "Windows 11"],
    ["0.0.0", "Windows"],
  ]) {
    const { specs } = await scanDevice({
      navigator: {
        userAgentData: {
          platform: "Windows",
          async getHighEntropyValues(keys) {
            assert.deepEqual(keys, ["platformVersion"]);
            return { platformVersion: hint };
          },
        },
      },
    });
    assert.equal(specs.os.value, expected);
  }
});

test("restricted APIs cannot break the rest of an approved scan", async () => {
  const denied = () => {
    throw new Error("Permission denied");
  };
  const { specs } = await scanDevice({
    navigator: {
      get hardwareConcurrency() {
        return denied();
      },
      userAgentData: { platform: "Android", getHighEntropyValues: denied },
    },
    document: { hidden: true, createElement: denied },
    screen: { width: 800, height: 1280 },
    requestAnimationFrame: denied,
  });
  assert.deepEqual(Object.keys(specs).sort(), ["display", "os"]);
  assert.equal(specs.os.value, "Android");
  assert.deepEqual((await scanDevice({})).specs, {});
});

test("renderer drops ANGLE metadata, flags software and releases the WebGL context", async () => {
  for (const [raw, output] of [
    [
      "ANGLE (AMD, AMD Radeon RX 5700 XT (0x0000731F) Direct3D11 vs_5_0 ps_5_0, D3D11)",
      "AMD Radeon RX 5700 XT",
    ],
    [
      "ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)",
      "Apple M2",
    ],
    [
      "ANGLE (Google, Vulkan 1.3 (SwiftShader Device), SwiftShader driver)",
      "SwiftShader (software)",
    ],
    ["Adreno (TM) 619", "Adreno (TM) 619"],
    ["", undefined],
  ]) {
    let released = false;
    const gl = {
      getExtension: (name) =>
        name === "WEBGL_lose_context"
          ? {
              loseContext() {
                released = true;
              },
            }
          : { UNMASKED_RENDERER_WEBGL: 1 },
      getParameter: () => raw,
    };
    const canvas = { getContext: (name) => (name === "webgl" ? gl : null) };
    const { specs } = await scanDevice({
      document: { createElement: () => canvas },
    });
    assert.equal(specs.gpu?.value, output);
    assert.equal(released, true);
  }
});

test("ignore isolated missed frames but omit unreliable cadence", async () => {
  async function run(interval) {
    let now = 0,
      count = 0;
    const { specs } = await scanDevice({
      requestAnimationFrame(callback) {
        queueMicrotask(() => callback((now += interval(count++))));
      },
    });
    return specs.refresh;
  }
  assert.deepEqual(await run((i) => (i === 10 ? 80 : 1000 / 144)), {
    value: "144 Hz",
    source: "Estimated",
  });
  assert.equal(await run((i) => (i % 2 ? 10 : 30)), undefined);
  assert.equal(await run(() => 0), undefined);
});
