import { chromium } from "playwright";
import { TOTP, Secret } from "otpauth";
import { operator, provision } from "./identity.mjs";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import assert from "node:assert/strict";
let api = await operator();
const origin = "http://127.0.0.1:3000";
const browser = await chromium.launch({ channel: "chrome" });
const pg = new Pool({ connectionString: process.env.DATABASE_URL });
const id = randomUUID(),
  password = randomUUID() + "!Ab",
  updated = randomUUID() + "!Ab";
async function emailLink(email) {
  for (let i = 0; i < 30; i++) {
    const messages = (
      await (await fetch("http://127.0.0.1:8025/api/v1/messages")).json()
    ).messages;
    const match = messages.find((m) => m.To.some((t) => t.Address === email));
    if (match) {
      const url = "http://127.0.0.1:8025/api/v1/message/" + match.ID;
      const msg = await (await fetch(url)).json();
      const link = msg.Text.match(/http:\/\/127\.0\.0\.1:8080\/[^\s]+/)?.[0];
      await fetch(url, { method: "DELETE" });
      if (link) return link;
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw Error("No test email");
}
async function test(admin) {
  const email = id + (admin ? "-admin" : "") + "@voyara.test";
  const realm = admin ? "voyara-admin" : "voyara";
  let otp;
  const prefix = admin ? "/admin" : "";
  const p = await browser.newPage({
    viewport: admin
      ? { width: 390, height: 844 }
      : { width: 1280, height: 850 },
  });
  p.setDefaultTimeout(15000);
  const click = (s) => p.locator(s).first().click();
  const fill = (s, v) => p.locator(s).first().fill(v);
  const sign = async (pass) => {
    await fill("#username", email);
    await fill("#password", pass);
    await click("#kc-login");
  };
  const start = async () => {
    await p.goto(origin + prefix + "/login");
    await click("a[href^='/auth/start']");
    await p.waitForSelector("#username");
  };
  try {
    if (admin) await provision(api, email, password);
    await p.goto(origin + prefix + "/dashboard");
    assert.equal(new URL(p.url()).pathname, prefix + "/login");
    await start();
    await p.evaluate(() =>
      Promise.all(document.getAnimations().map((a) => a.finished)),
    );
    await p.screenshot({ path: "preview-" + realm + ".png" });
    if (admin) {
      assert.equal(await p.locator("#kc-registration a").count(), 0);
      await sign(password);
      for (let i = 0; i < 2; i++) {
        await p.waitForSelector("#password-new, #totp");
        if (await p.locator("#password-new").count()) {
          await fill("#password-new", updated);
          await fill("#password-confirm", updated);
        } else {
          if (!(await p.locator("#kc-totp-secret-key").count()))
            await click('#mode-manual, a[href*="mode=manual"]');
          const key = (
            await p.locator("#kc-totp-secret-key").innerText()
          ).replaceAll(" ", "");
          otp = new TOTP({ secret: Secret.fromBase32(key) });
          await fill("#totp", otp.generate());
          await fill("#userLabel", "Local test");
        }
        await click("input[type=submit],button[type=submit]");
      }
    } else {
      await click("#kc-registration a");
      await fill("#firstName", "Test");
      await fill("#lastName", "Traveller");
      await fill("#email", email);
      await click("input[type=submit],button[type=submit]");
      await p.goto(await emailLink(email));
      await fill("#password-new", password);
      await fill("#password-confirm", password);
      await click("input[type=submit],button[type=submit]");
    }
    await p.waitForURL(origin + prefix + "/dashboard");
    await p.reload();
    assert.ok((await p.locator("body").innerText()).includes(email));
    if (!admin) {
      const r = await p.request.get(origin + "/admin/dashboard", {
        maxRedirects: 0,
      });
      assert.equal(r.status(), 307);
    }
    await click("form[action='/auth/logout'] button");
    await p.waitForURL(origin + "/");
    await p.goto(origin + prefix + "/dashboard");
    assert.equal(new URL(p.url()).pathname, prefix + "/login");
    await start();
    if (!admin) {
      await sign(password);
      await p.waitForURL(origin + "/dashboard");
      await click("form[action='/auth/logout'] button");
      await p.waitForURL(origin + "/");
      await start();
      await click('a[href*="reset-credentials"]');
      await fill("#username", email);
      await click("input[type=submit],button[type=submit]");
      await p.goto(await emailLink(email));
      await fill("#password-new", updated);
      await fill("#password-confirm", updated);
      await click("input[type=submit],button[type=submit]");
      await p.waitForURL(origin + "/dashboard");
    } else {
      await sign(updated);
      await p.waitForSelector("#otp");
      const current = otp.generate();
      while (otp.generate() === current)
        await new Promise((resolve) => setTimeout(resolve, 500));
      await fill("#otp", otp.generate());
      await click("#kc-login");
      await p.waitForURL(origin + "/admin/dashboard");
      await click("form[action='/auth/logout'] button");
      await p.waitForURL(origin + "/");
    }
    console.log(realm, "passed");
  } catch (err) {
    console.log(
      new URL(p.url()).pathname,
      await p
        .locator("input,button")
        .evaluateAll((nodes) => nodes.map((n) => n.id)),
      await p.locator(".alert,.kc-feedback-text").allTextContents(),
    );
    console.log(
      err.name,
      err.message
        .split("\n")
        .filter((l) => l.includes("locator(") && !l.includes("http"))
        .slice(0, 2),
      await p.locator("a").evaluateAll((links) => links.map((a) => a.id)),
    );
    process.exitCode = 1;
  } finally {
    await p.close();
    api = await operator();
    const users = await api(
      "/" + realm + "/users?exact=true&email=" + encodeURIComponent(email),
    );
    for (const user of users)
      if (user.email === email)
        await api("/" + realm + "/users/" + user.id, "DELETE");
    await pg.query('DELETE FROM "User" WHERE email=$1', [email]);
  }
}
try {
  await test(false);
  await test(true);
} finally {
  await browser.close();
  await pg.end();
}
