import assert from "node:assert/strict";
import { chromium, firefox, webkit } from "playwright";
const origin = process.env.PREVIEW_ORIGIN;
assert.match(origin ?? "", /^http:\/\/127\.0\.0\.1:\d+$/);
for (const engine of [chromium, firefox, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    for (const width of [320, 1366]) {
      const page = await browser.newPage({
        viewport: { width, height: 800 },
        reducedMotion: "reduce",
      });
      page.setDefaultTimeout(12000);
      const errors = [];
      page.on("pageerror", (err) => errors.push(err.name));
      for (const path of ["/", "/login", "/admin/login", "/discover"]) {
        const response = await page.goto(origin + path, {
          waitUntil: "networkidle",
        });
        assert.equal(response.status(), 200);
        await page.getByRole("main").waitFor();
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          engine.name() + " " + path + " overflow at " + width,
        );
        if (path === "/") {
          const toggle = page.getByRole("button", {
            name: "Dark mode",
            exact: true,
          });
          await toggle.focus();
          await page.keyboard.press("Enter");
          await page
            .getByRole("button", { name: "Light mode", exact: true })
            .waitFor();
          await page.reload({ waitUntil: "networkidle" });
          assert.equal(
            await page.locator("html").getAttribute("data-theme"),
            "dark",
          );
        }
      }
      assert.deepEqual(errors, []);
      console.log(
        engine.name(),
        browser.version(),
        width,
        "public layout and theme passed",
      );
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
