import assert from "node:assert/strict";
import { chromium } from "playwright";
const origin = process.env.PREVIEW_ORIGIN || "http://127.0.0.1:3000";
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const response = await page.goto(origin);
  assert.equal(response.headers()["x-frame-options"], "DENY");
  assert.equal(
    (await (await page.request.get(origin + "/api/health")).json()).ready,
    true,
  );
  const manifest = await (
    await page.request.get(origin + "/manifest.webmanifest")
  ).json();
  assert.equal(manifest.display, "standalone");
  for (const icon of manifest.icons)
    assert.equal((await page.request.get(origin + icon.src)).status(), 200);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, {
    timeout: 12000,
  });
  await page.context().setOffline(true);
  await page.goto(origin + "/dashboard");
  assert.equal(
    await page.evaluate(() =>
      document.body.innerText.toLowerCase().includes("connection unavailable"),
    ),
    true,
  );
  console.log("Local readiness, headers, manifest and offline recovery passed");
} finally {
  await browser.close();
}
