import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("overview renders records without inspection or hardware uploads", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "hardwareConcurrency", {
      get() {
        throw Error("Unexpected device scan");
      },
    });
  });
  const errors: string[] = [],
    writes: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (r.method() === "POST") writes.push(r.url());
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Platform overview" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Popular hardware" }),
  ).toBeVisible();
  await expect(page.getByText("Demo dataset", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "7D", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "7D", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Hardware category").selectOption("gpu");
  await expect(page.locator(".popular-list")).toContainText("RTX");
  await page.getByRole("button", { name: "Demo dataset" }).click();
  await page.getByRole("button", { name: "Public community records" }).click();
  await expect(page.locator(".metric-bottom").first()).toContainText("0");
  expect(errors).toEqual([]);
  expect(writes).toEqual([]);
});
test("manual input, scan decline, execution consent and local results", async ({
  page,
}) => {
  let scanned = 0;
  await page.exposeFunction("recordScan", () => scanned++);
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "hardwareConcurrency", {
      get() {
        (window as any).recordScan();
        return 4;
      },
    }),
  );
  const uploads: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST") uploads.push(r.url());
  });
  await page.goto("/devices");
  await page.getByRole("button", { name: "Scan My Device" }).click();
  await page.getByRole("button", { name: "Enter manually" }).click();
  expect(scanned).toBe(0);
  await page
    .getByLabel("Processor", { exact: false })
    .first()
    .fill("Local test processor");
  await expect(
    page.locator("label").filter({ hasText: "Processor" }).first(),
  ).toContainText("User-entered");
  await page.goto("/benchmark");
  await page
    .getByRole("button", { name: "Start benchmark", exact: true })
    .click();
  await page.getByRole("button", { name: "Decline" }).click();
  await expect(
    page.getByRole("heading", { name: "Local results" }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Start benchmark", exact: true })
    .click();
  await page.getByRole("button", { name: "Allow and run locally" }).click();
  await expect(
    page.getByRole("heading", { name: "Local results" }),
  ).toBeVisible();
  const history = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("sb-history") || "[]"),
  );
  expect(history).toHaveLength(2);
  expect(history[0].passes).toHaveLength(3);
  expect(history[0].score).toBeGreaterThan(0);
  expect(uploads).toEqual([]);
});
test("discover, compare and export demonstration configurations", async ({
  page,
}) => {
  await page.goto("/discover");
  await expect(page.locator(".product-cell").first()).toBeVisible();
  await page.locator(".product-cell").first().click();
  await expect(
    page.getByRole("heading", { name: "Configuration snapshot" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Compare this configuration" })
    .click();
  await page.locator(".pick[aria-pressed=false]").first().click();
  await expect(
    page.getByRole("heading", { name: "System comparison" }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  expect((await download).suggestedFilename()).toContain("comparison");
});
test("mobile page, navigation, command search and accessibility", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Popular hardware" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.getByLabel("Open navigation").click();
  await page.getByRole("link", { name: "My devices", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "My devices", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Control+k");
  await expect(
    page.getByRole("dialog", { name: "Search the workspace" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Popular hardware" }),
  ).toBeVisible();
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(scan.violations.map((v) => v.id)).toEqual([]);
});
