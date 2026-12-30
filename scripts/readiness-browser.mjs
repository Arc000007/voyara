import { createHash, randomUUID } from "node:crypto";
import { Pool } from "pg";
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
  assert.equal(response.headers()["x-content-type-options"], "nosniff");
  assert.match(
    response.headers()["content-security-policy"],
    /frame-ancestors 'none'/,
  );
  // Only enable fixture writes on the throwaway, loopback test cluster.
  if (
    /^postgresql:\/\/postgres@127\.0\.0\.1:\d+\/postgres$/.test(
      process.env.DATABASE_URL ?? "",
    )
  ) {
    const db = new Pool({ connectionString: process.env.DATABASE_URL });
    const id = randomUUID();
    const token = randomUUID();
    const account = await browser.newPage({ reducedMotion: "reduce" });
    account.setDefaultTimeout(7000);
    try {
      await db.query(
        `INSERT INTO "User"(id,"identitySubject",email,role,status,name,"updatedAt") VALUES($1,$2,$3,'USER','ACTIVE','Navigation',now())`,
        [id, "fixture:" + id, id + "@voyara.test"],
      );
      await db.query(
        `INSERT INTO "Session"(digest,"userId","idToken",expires) VALUES($1,$2,'fixture',now()+interval '5 minutes')`,
        [createHash("sha256").update(token).digest("hex"), id],
      );
      await account
        .context()
        .addCookies([{ url: origin, name: "voyara", value: token }]);
      for (const width of [1366, 390, 320]) {
        await account.setViewportSize({ width, height: 720 });
        await account.goto(origin + "/dashboard", { waitUntil: "networkidle" });
        const nav = account.getByRole("navigation", { name: "Dashboard" });
        await nav.waitFor();
        for (const name of [
          "Overview",
          "Safety",
          "Stays",
          "Passport",
          "Nearby",
          "Zones",
          "Complaints",
          "Bookings",
          "Contacts",
          "Support",
        ]) {
          assert.equal(
            await nav
              .getByRole("link", { name, exact: true })
              .getAttribute("href"),
            "?section=" + name,
          );
        }
        const skip = account.getByRole("button", { name: "Skip to content" });
        await skip.focus();
        await account.keyboard.press("Enter");
        await account.waitForFunction(
          () => document.activeElement?.tagName === "MAIN",
        );
        await nav.evaluate((el) =>
          el.scrollTo({ left: el.scrollWidth, top: el.scrollHeight }),
        );
        await account.evaluate(() =>
          window.scrollTo(0, document.body.scrollHeight),
        );
        const shortcut = account.getByRole("link", { name: "Local help desk" });
        assert.ok(
          await shortcut.evaluate((el) => {
            const box = el.getBoundingClientRect();
            return (
              box.top >= 0 &&
              box.bottom <= innerHeight &&
              box.left >= 0 &&
              box.right <= innerWidth &&
              document.documentElement.scrollWidth <= innerWidth
            );
          }),
          "Persistent help at " + width,
        );
        await shortcut.click();
        await account
          .getByRole("heading", { name: "Voyara help desk" })
          .waitFor();
      }
      console.log(
        "Dashboard routes, keyboard skip, mobile layout and help passed",
      );
    } finally {
      await account.close();
      await db.query(
        'DELETE FROM "User" WHERE id=$1 AND "identitySubject"=$2',
        [id, "fixture:" + id],
      );
      await db.end();
    }
  } else console.log("Dashboard fixture skipped outside isolated PostgreSQL");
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
