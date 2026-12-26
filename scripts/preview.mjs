import { chromium } from "playwright";
import assert from "node:assert/strict";

const origin = process.env.PREVIEW_ORIGIN || "http://127.0.0.1:3000";
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [width, height] of [
    [1440, 960],
    [390, 844],
    [320, 680],
    [375, 812],
    [430, 932],
    [768, 1024],
    [1024, 768],
    [1366, 840],
    [1920, 1080],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
    });
    const errors = [];
    page.setDefaultTimeout(4000);
    page.on("pageerror", (e) => errors.push(e.name));
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    const mobile = width <= 1020;
    async function menu() {
      if (mobile) await click("Open menu");
    }
    async function capture(theme) {
      await page.evaluate(() => window.scrollTo(0, 0));
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "Horizontal overflow at " + width,
      );
      assert.ok(
        await page
          .locator(".pitch h1")
          .evaluate(
            (e) =>
              e.clientHeight < 2.3 * parseFloat(getComputedStyle(e).fontSize),
          ),
        "Heading wrap at " + width,
      );
      if ([390, 1440].includes(width)) {
        const path = "preview-" + width + "-" + theme;
        await page.screenshot({ path: path + ".png" });
        await page.evaluate(async () => {
          for (const img of document.images) img.loading = "eager";
          await Promise.all([...document.images].map((img) => img.decode()));
        });
        await page.screenshot({ path: path + "-full.png", fullPage: true });
      }
    }
    await page.goto(origin, { waitUntil: "networkidle" });
    await capture("light");
    if (mobile) {
      await menu();
      await page.keyboard.press("Escape");
      assert.equal(
        await page.locator(".menu-button").getAttribute("aria-expanded"),
        "false",
      );
    }
    await menu();
    await click("Digital ID");
    await page.getByRole("dialog", { name: "Digital passport" }).waitFor();
    await page.keyboard.press("Escape");
    await menu();
    await click("Safety");
    await page.getByRole("dialog", { name: "Tourist safety" }).waitFor();
    await click("Close details");
    await page.locator("#escrow").click();
    await page.getByRole("dialog", { name: "Blockchain escrow" }).waitFor();
    await click("Close details");
    await click("Next destination");
    await click("Kyoto, Japan");
    await click("Save destination");
    await click("Close");
    await click("Previous destination");
    await click("Dark mode");
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Light mode" }).waitFor();
    await capture("dark");
    await menu();
    await page.getByRole("link", { name: "Saved (1)" }).click();
    assert.equal(await page.locator("article").count(), 1);
    await click("Save Kyoto");
    await page.getByRole("button", { name: "Show all destinations" }).waitFor();
    assert.equal(await page.locator("article").count(), 0);
    await click("Show all destinations");
    await page.getByRole("searchbox").fill("coast");
    await page.locator("article").first().waitFor();
    assert.equal(await page.locator("article").count(), 1);
    assert.deepEqual(errors, []);
    console.log(width, "passed");
    await page.close();
  }
  const page = await browser.newPage({ reducedMotion: "no-preference" });
  await page.goto(origin, { waitUntil: "networkidle" });
  const stage = page.locator(".passport-stage");
  await stage.hover({ position: { x: 50, y: 60 } });
  assert.ok(
    await stage.evaluate((node) => node.style.getPropertyValue("--turn")),
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await page
      .locator(".glass-id")
      .evaluate((el) => getComputedStyle(el).animationName),
    "none",
  );
  console.log("Pointer tilt and reduced motion passed");
} finally {
  await browser.close();
}
