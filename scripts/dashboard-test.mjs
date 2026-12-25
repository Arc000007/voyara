import "dotenv/config";
import { chromium } from "playwright";
import { Pool } from "pg";
import { randomUUID, createHash } from "node:crypto";
import assert from "node:assert/strict";
const origin = "http://127.0.0.1:3000";
const pg = new Pool({ connectionString: process.env.DATABASE_URL });
const browser = await chromium.launch({ channel: "chrome" });
const ids = [];
async function fixture(role, name) {
  const id = randomUUID(),
    token = randomUUID();
  const digest = createHash("sha256").update(token).digest("hex");
  await pg.query(
    `INSERT INTO "User"(id,"identitySubject",email,role,status,name,"updatedAt") VALUES($1,$2,$3,$4,'ACTIVE',$5,now())`,
    [id, "test:" + id, name + id.slice(0, 6) + "@voyara.test", role, name],
  );
  ids.push(id);
  await pg.query(
    `INSERT INTO "Session"(digest,"userId","idToken",expires) VALUES($1,$2,'fixture',now()+interval '10 minutes')`,
    [digest, id],
  );
  const page = await browser.newPage({
    viewport: { width: 1366, height: 900 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(4500);
  await page
    .context()
    .addCookies([{ url: origin, name: "voyara", value: token }]);
  return page;
}
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
const fill = (p, name, value) =>
  p
    .locator('[name="' + name + '"]:visible')
    .first()
    .fill(value);
const check = async (p, text) =>
  p.getByText(text, { exact: false }).first().waitFor();
async function shot(p, name) {
  await p.screenshot({ path: "preview-" + name + ".png", fullPage: true });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
}
try {
  const p = await fixture("USER", "River"),
    a = await fixture("ADMIN", "Alex"),
    other = await fixture("USER", "Sky");
  const travel = (section) => p.goto(origin + "/dashboard?section=" + section);
  const admin = (section) =>
    a.goto(origin + "/admin/dashboard?section=" + section);
  await p.goto(origin, { waitUntil: "networkidle" });
  await click(p, "Save Kyoto");
  await check(p, "Saved (1)");
  await travel("Saved");
  await check(p, "Kyoto");
  await p.getByText("Plan trip").click();
  await fill(p, "start", "2032-06-01");
  await fill(p, "finish", "2032-06-08");
  await click(p, "Save trip");
  await check(p, "2032-06-08");
  const trip = (
    await pg.query('SELECT id FROM "Trip" WHERE owner=$1', [ids[0]])
  ).rows[0];
  const post = (page, form) =>
    page.request.post(origin + "/actions", {
      headers: { origin },
      form,
      maxRedirects: 0,
    });
  assert.equal(
    (await post(other, { action: "deleteTrip", id: trip.id })).status(),
    403,
  );
  assert.equal(
    (await post(p, { action: "suspend", id: ids[2] })).status(),
    403,
  );
  await travel("Contacts");
  await fill(p, "name", "Local contact");
  await fill(p, "phone", "5550100123");
  await click(p, "Save contact");
  await check(p, "5550100123");
  await travel("Account");
  await fill(p, "name", "Riley");
  await click(p, "Save profile");
  await check(p, "Changes saved");
  await travel("Support");
  await fill(p, "message", "Can I edit my travel dates?");
  await click(p, "Send request");
  await check(p, "Request submitted");
  await travel("Overview");
  await check(p, "Hello, Riley");
  await shot(p, "traveller-dashboard");
  await p.setViewportSize({ width: 375, height: 820 });
  await click(p, "Dark mode");
  await shot(p, "traveller-mobile");
  await travel("Trips");
  await p.locator("summary").first().click();
  await p.locator("details textarea").fill("Train tickets");
  await p.locator("details").getByText("Save trip").click();
  await check(p, "Changes saved");
  await p.locator("summary").click();
  assert.equal(
    await p.locator("details textarea").inputValue(),
    "Train tickets",
  );
  await click(p, "Delete trip");
  await check(p, "No trips planned");
  await travel("Contacts");
  await p.locator("summary").click();
  await p.locator("details [name=phone]").fill("5550100555");
  await p.locator("details").getByText("Save contact").click();
  await check(p, "5550100555");
  await p.locator("summary").click();
  await click(p, "Remove contact");
  await check(p, "Removed.");
  await travel("Saved");
  await click(p, "Remove");
  await check(p, "Use the heart");
  await admin("Travellers");
  const sky = a
    .locator("details")
    .filter({ hasText: "Sky" + ids[2].slice(0, 6) });
  await sky.locator("summary").click();
  await sky.getByText("Revoke sessions").click();
  await check(a, "Sessions revoked");
  await other.goto(origin + "/dashboard");
  assert.equal(new URL(other.url()).pathname, "/login");
  await admin("Overview");
  await shot(a, "admin-dashboard");
  await admin("Support");
  const ticket = a
    .locator(".entry")
    .filter({ hasText: "Can I edit my travel dates?" })
    .filter({ hasText: /River.{6}@voyara.test/i })
    .first();
  await ticket.locator("textarea").fill("Yes, expand your trip to edit dates.");
  await ticket.locator("button").click();
  await check(a, "Support request answered");
  await travel("Support");
  await check(p, "Yes, expand");
  await admin("Travellers");
  await fill(a, "q", "River" + ids[0].slice(0, 6));
  await click(a, "Filter");
  await check(a, "River" + ids[0].slice(0, 6));
  const person = a
    .locator("details")
    .filter({ hasText: "Riley" })
    .filter({ hasText: /River.{6}@voyara.test/i })
    .first();
  await person.locator("summary").click();
  await person.getByText("Suspend account").click();
  await check(a, "Account suspended");
  await travel("Overview");
  assert.equal(new URL(p.url()).pathname, "/login");
  await person.locator("summary").click();
  await person.getByText("Reactivate account").click();
  await check(a, "Account reactivated");
  await admin("Activity");
  await check(a, "Account suspended");
  await check(a, "Account reactivated");
  await a.setViewportSize({ width: 320, height: 700 });
  await shot(a, "admin-mobile");
  console.log("Dashboard workflows passed");
} finally {
  await browser.close();
  await pg.query('DELETE FROM "User" WHERE id=ANY($1::uuid[])', [ids]);
  await pg.end();
}
