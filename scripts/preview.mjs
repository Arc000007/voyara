import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [width, height] of [
    [1366, 840],
    [390, 844],
    [320, 680],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://127.0.0.1:3000", { waitUntil: "networkidle" });
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click({ timeout: 4000 });
    const snap = async (name) =>
      page.screenshot({ path: "preview-" + name + ".png" });
    await snap(width);
    await click("Next destination");
    await click("Kyoto, Japan");
    await click("Save destination");
    await click("Close");
    await click("Previous destination");
    await click("Dark mode");
    await page.reload({ waitUntil: "networkidle" });
    await page
      .getByRole("button", { name: "Light mode" })
      .waitFor({ timeout: 3000 });
    await snap(width + "-dark");
    await page
      .getByRole("link", { name: "Saved (1)" })
      .click({ timeout: 3000 });
    assert.equal(await page.locator("article").count(), 1);
    await click("Save Kyoto");
    assert.equal(await page.locator("article").count(), 0);
    await click("Show all destinations");
    await page.getByRole("searchbox").fill("coast");
    assert.equal(await page.locator("article").count(), 1);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.deepEqual(errors, []);
    console.log(width, "passed");
    await page.close();
  }
} finally {
  await browser.close();
}
