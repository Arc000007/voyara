import { chromium, firefox, webkit } from "playwright";
import assert from "node:assert/strict";
const url = process.argv[2];
for (const engine of [chromium, firefox, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const p = await browser.newPage({ viewport: { width: 360, height: 800 } });
    p.on("pageerror", (e) => console.log(e.name));
    await p.goto(url);
    p.setDefaultTimeout(10000);
    const click = (id) => p.locator("#" + id).click();
    const check = (text) =>
      p.getByText(text, { exact: true }).first().waitFor();
    await p.getByRole("button", { name: "Paris" }).click();
    await click("book");
    await check("Demo pass active");
    await click("verify");
    await check("Local receipt matches this trip.");
    await click("send");
    await click("desk");
    for (let i = 0; i < 3; i++) await click("advance");
    await click("traveller");
    await check("Paris · Resolved");
    await click("theme");
    await click("reset");
    await check("No active pass");
    for (const width of [320, 390, 1366]) {
      await p.setViewportSize({ width, height: 850 });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        String(width),
      );
    }
    if (engine === chromium) {
      await p
        .locator("#file")
        .setInputFiles("public/travel/1493976040374-85c8e12f0c0e.jpg");
      await p
        .locator("#match")
        .filter({ hasText: /visual match/i })
        .waitFor({ timeout: 190000 });
    }
    console.log(engine.name(), "passed");
  } finally {
    await browser.close();
  }
}
