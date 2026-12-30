import { audit, sample } from "./release-sample.mjs";
import { createHash, randomUUID } from "node:crypto";
import { Pool } from "pg";
import assert from "node:assert/strict";
import { releaseMatrix } from "./release-matrix.mjs";
import { chromium } from "playwright";
const origin = process.env.PREVIEW_ORIGIN || "http://127.0.0.1:3000";
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const asserted = new Set();
const browser = await chromium.launch({ channel: "chrome" });
try {
  await sample(origin);
  let issues = 0;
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
  asserted.add("GET /api/health");
  for (const path of [
    "/actions",
    "/reservations",
    "/auth/logout",
    "/api/alerts",
    "/api/evidence",
    "/api/escrow",
    "/api/intelligence",
    "/api/market",
    "/api/passport",
    "/api/planner",
    "/api/verify",
    "/api/wallet",
  ]) {
    const rejected = await page.request.post(origin + path, {
      headers: { Origin: "https://invalid.example" },
      maxRedirects: 0,
    });
    assert.equal(rejected.status(), path === "/api/evidence" ? 404 : 403, path);
    asserted.add("POST " + path);
  }
  const deleted = await page.request.delete(origin + "/api/intelligence", {
    headers: { Origin: "https://invalid.example" },
    maxRedirects: 0,
  });
  assert.equal(deleted.status(), 403);
  asserted.add("DELETE /api/intelligence");
  for (const [path, status] of Object.entries({
    "/api/intelligence": 401,
    "/api/alerts": 403,
    "/api/evidence": 404,
    "/api/metadata": 404,
    "/property-photo": 404,
    "/ipfs/invalid": 400,
    "/dashboard": 307,
    "/admin/dashboard": 307,
    "/auth/callback": 307,
    "/auth/start": 307,
  })) {
    const result = await page.request.get(origin + path, { maxRedirects: 0 });
    assert.equal(result.status(), status, path);
    const destination = result.headers().location;
    if (path === "/dashboard")
      assert.equal(new URL(destination, origin).href, origin + "/login");
    if (path === "/admin/dashboard")
      assert.equal(new URL(destination, origin).href, origin + "/admin/login");
    if (path === "/auth/callback")
      assert.equal(destination, origin + "/login?error=failed");
    if (
      path === "/auth/start" &&
      destination !== origin + "/login?error=offline"
    ) {
      const target = new URL(destination);
      assert.equal(
        target.searchParams.get("redirect_uri"),
        origin + "/auth/callback",
      );
      assert.equal(target.searchParams.get("code_challenge_method"), "S256");
    }
    asserted.add("GET " + (path === "/ipfs/invalid" ? "/ipfs/[cid]" : path));
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  page.setDefaultTimeout(8000);
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("link", { name: "Skip to content" }).focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.activeElement?.id === "content");
  assert.equal(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).scrollBehavior,
    ),
    "auto",
  );
  await page.getByRole("button", { name: "Open menu" }).focus();
  await page.keyboard.press("Enter");
  const overview = page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Overview" });
  await overview.waitFor();
  await page.waitForFunction(
    () => document.activeElement?.textContent === "Overview",
  );
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    () => document.activeElement?.getAttribute("aria-label") === "Open menu",
  );
  const dark = page.getByRole("button", { name: "Dark mode", exact: true });
  await dark.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Light mode", exact: true }).waitFor();
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  issues += await audit(page, "home-dark");
  await page.getByRole("button", { name: "Light mode", exact: true }).click();
  await dark.waitFor();
  const footer = page.getByRole("contentinfo");
  for (const label of ["About", "Contact"]) {
    await footer.getByRole("link", { name: label, exact: true }).click();
    assert.equal(new URL(page.url()).hash, "#" + label.toLowerCase());
    await page.locator("#" + label.toLowerCase() + " h2").waitFor();
  }
  asserted.add("GET /");
  issues += await audit(page, "home-light");
  await page.getByRole("link", { name: "Sign in for support" }).click();
  await page.getByRole("heading", { name: "Welcome back" }).waitFor();
  issues += await audit(page, "login");
  asserted.add("GET /login");
  await page.goto(origin, { waitUntil: "networkidle" });
  await page.getByRole("link", { name: "Discover stays", exact: true }).click();
  await page.getByRole("heading", { name: "Discover stays" }).waitFor();
  issues += await audit(page, "discover");
  asserted.add("GET /discover");
  await page.getByRole("link", { name: "Voyara", exact: true }).click();
  await footer.getByRole("link", { name: "Administrator sign in" }).click();
  await page.getByRole("heading", { name: "Admin sign in" }).waitFor();
  issues += await audit(page, "admin-login");
  asserted.add("GET /admin/login");
  await page.goto(origin, { waitUntil: "networkidle" });
  console.log(
    "Public keyboard navigation, theme persistence, discovery and sign-in passed",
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
      await account.goto(origin, { waitUntil: "networkidle" });
      await account
        .locator("#contact")
        .getByRole("link", { name: "Open support" })
        .click();
      await account
        .getByRole("heading", { name: "Support requests" })
        .waitFor();
      assert.equal(
        new URL(account.url()).searchParams.get("section"),
        "Support",
      );
      for (const width of [1366, 390, 320]) {
        await account.setViewportSize({ width, height: 720 });
        await account.goto(origin + "/dashboard", { waitUntil: "networkidle" });
        const nav = account.getByRole("navigation", { name: "Dashboard" });
        await nav.waitFor();
        if (width !== 390) issues += await audit(account, "dashboard-" + width);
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
      asserted.add("GET /dashboard");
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
  assert.equal(
    issues,
    0,
    "Accessibility failures on public or traveller screens",
  );
  await page.context().setOffline(true);
  await page.goto(origin + "/dashboard");
  assert.equal(
    await page.evaluate(() =>
      document.body.innerText.toLowerCase().includes("connection unavailable"),
    ),
    true,
  );
  assert.deepEqual(releaseMatrix(asserted).unchecked, []);
  console.log("Local readiness, headers, manifest and offline recovery passed");
} finally {
  await browser.close();
}
