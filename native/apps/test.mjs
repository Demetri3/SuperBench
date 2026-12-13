// Test the installed HTML and real workers in Chromium. Native calls are isolated test doubles.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("./build/assets/index.html", import.meta.url));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
try {
  for (const [kind, width] of [
    ["Android", 390],
    ["Windows", 1120],
  ]) {
    const p = await browser.newPage({ viewport: { width, height: 850 } });
    const errors = [],
      requests = [];
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    p.on("console", (e) => {
      if (e.type() === "error") console.log(e.text().slice(0, 240));
    });
    p.setDefaultTimeout(8500);
    const url = "https://app.superbench.invalid/index.html";
    await p.route("**/*", (route) => {
      if (route.request().url() === url)
        return route.fulfill({ body: app, contentType: "text/html" });
      requests.push(route.request().url());
      return route.abort();
    });
    await p.addInitScript((kind) => {
      window.messages = [];
      let dispatch = (data) => window.receiveSuperBench(data);
      function send(action) {
        window.messages.push(action);
        if (action === "scan")
          setTimeout(
            () =>
              dispatch({
                type: "scan",
                values: {
                  cpu: "Test processor",
                  gpu: "Test GPU",
                  model: "Test model",
                  os: kind,
                },
              }),
            10,
          );
      }
      if (kind === "Android") window.SuperBenchAndroid = { send };
      else
        window.chrome.webview = {
          postMessage: send,
          addEventListener: (name, fn) => {
            dispatch = (data) => fn({ data });
          },
        };
    }, kind);
    await p.goto(url);
    await p.waitForTimeout(400);
    const commands = () => p.evaluate(() => window.messages);
    const check = async () =>
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    await check();
    if (process.env.SCREENSHOTS)
      await p.screenshot({ path: "/tmp/app" + kind + ".png" });
    await p.click("#quick-scan");
    await p.click("#close");
    assert.deepEqual(await commands(), []);
    await p.click("#quick-scan");
    await p.click("#body .primary");
    await p.getByText("Native-reported").first().waitFor();
    assert.deepEqual(await commands(), ["scan"]);
    await check();
    await p.click("#save");
    await p.locator("#body input").first().check();
    await p.locator("#body input").last().check();
    await p.click("#body .primary");
    const privateDraft = JSON.parse(
      decodeURIComponent((await commands())[1].slice(7)),
    );
    assert.equal(privateDraft.kind, "device");
    assert.deepEqual(Object.keys(privateDraft.specs), ["cpu"]);
    await p.click("[data-page=home]");
    await p.click("#run");
    await p.click("#body .primary");
    await p.evaluate(() => window.receiveSuperBench({ type: "pause" }));
    assert.match(await p.textContent("#heading"), /interrupted/);
    await p.click("#close");
    for (const [group, id] of [
      ["CPU", "cpu-int-v1"],
      ["CPU", "cpu-wasm-v1"],
      ["CPU", "cpu-multi-v1"],
      ["Memory", "mem-copy-v1"],
      ["Memory", "mem-stream-v1"],
      ["Memory", "mem-random-v1"],
      ["GPU", "gpu-webgl-v1"],
      ["GPU", "gpu-webgpu-v1"],
    ]) {
      await p.click("[data-page=home]");
      await p.click('[data-type="' + group + '"]');
      await p.selectOption("#workload", id);
      await p.click("#run");
      await p.click("#body .primary");
      await p.waitForFunction(
        () =>
          !document.querySelector("#results").hidden ||
          document
            .querySelector("#heading")
            .textContent.includes("unavailable"),
      );
      if (await p.isVisible("#modal")) {
        console.log(id, await p.innerText("#body"));
        assert.equal(group, "GPU");
        await p.click("#close");
        continue;
      }
      assert.equal(
        await p.locator("article").first().locator(".pass").count(),
        3,
      );
      console.log(kind, id, await p.locator(".score").first().textContent());
      await check();
    }
    await p.click("[data-page=results]");
    await p.locator("#runs .primary").first().click();
    await p.locator("#body input").last().check();
    await p.click("#body .primary");
    const result = JSON.parse(
      decodeURIComponent((await commands())[2].slice(7)),
    );
    assert.equal(result.passes.length, 3);
    assert.deepEqual(result.specs, {});
    assert.equal(result.publish, undefined);
    await p.click("#account");
    await p.click("#rankings");
    assert.deepEqual((await commands()).slice(-2), ["account", "rankings"]);
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
