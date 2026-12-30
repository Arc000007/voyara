import "dotenv/config";
import { chromium } from "playwright";
import { Pool } from "pg";
import { randomUUID, createHash } from "node:crypto";
import assert from "node:assert/strict";
const origin = process.env.PREVIEW_ORIGIN || "http://127.0.0.1:3000";
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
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
const hotel = "Workflow test " + randomUUID().slice(0, 8);
const stays =
  origin +
  "/dashboard?section=Stays&destination=Kyoto&q=" +
  encodeURIComponent(hotel);
const post = (p, form) =>
  p.request.post(origin + "/reservations", {
    form,
    headers: { origin },
    maxRedirects: 0,
  });
const day = (n) =>
  new Date(Date.now() + (n * 24 + 5.5) * 3600000).toISOString().slice(0, 10);
try {
  const a = await fixture("ADMIN", "Operator"),
    p = await fixture("USER", "Traveller"),
    other = await fixture("USER", "Second");
  await a.goto(origin + "/admin/dashboard?section=Hotels");
  await fill(a, "name", hotel);
  await a
    .locator('form[method="post"] select[name=destination]')
    .selectOption("Kyoto");
  await fill(a, "address", "Temporary local test inventory");
  await fill(a, "description", "Test suite · Balcony");
  await fill(a, "city", "Gion");
  await fill(a, "amenities", "Breakfast, Lift, Lift");
  await a
    .locator("input[name=photo]")
    .first()
    .setInputFiles("public/travel/1493976040374-85c8e12f0c0e.jpg");
  await click(a, "Save property");
  await check(a, "Property saved");
  const property = a.locator("section").filter({ hasText: hotel }).last();
  await property.getByText("Add room").click();
  await property.locator("[name=label]").fill("Suite 1");
  await property.locator("[name=capacity]").fill("2");
  await property.locator("[name=rate]").fill("3900");
  await property.getByText("Save room").click();
  await check(a, "Room saved");
  await property.getByText("Publish hotel").click();
  await check(a, "Hotel published");
  await shot(a, "hotels");
  const duplicate = await post(a, {
    action: "hotel",
    name: hotel.toUpperCase().replace(" ", "   "),
    address: "Test",
    description: "Test",
    destination: "Kyoto",
  });
  assert.match(duplicate.headers().location, /already/);
  const badName = "Invalid source " + randomUUID();
  try {
    await pg.query(
      `INSERT INTO "Hotel"(name,destination,address,description,website,published) VALUES($1,'Kyoto','Example','Test','https://invalid.test/',true)`,
      [badName],
    );
    await p.goto(
      origin + "/dashboard?section=Stays&q=" + encodeURIComponent(badName),
    );
    await check(p, "No matching stays");
  } finally {
    await pg.query('DELETE FROM "Hotel" WHERE name=$1', [badName]);
  }
  const directoryId = (
    await pg.query(`SELECT id FROM "Hotel" WHERE name='Aman Kyoto'`)
  ).rows[0].id;
  const stamp = (n) =>
    new Date(Date.now() - n * 60000).toISOString().slice(0, 16);
  const record = {
    action: "recordQuote",
    id: directoryId,
    arrival: day(0),
    departure: day(1),
    guests: "1",
    observed: stamp(2),
    total: "5678",
    confirmed: "yes",
  };
  const listing = origin + "/dashboard?section=Stays&destination=Kyoto&q=Aman";
  assert.equal((await post(p, record)).status(), 403);
  for (const n of [-10, 16])
    assert.match(
      (await post(a, { ...record, observed: stamp(n) })).headers().location,
      /newer/,
    );
  await a.getByText("Record a directory quote").click();
  await a.locator("summary").filter({ hasText: "Aman Kyoto" }).click();
  const edit = a
    .locator('form:has(input[value="recordQuote"])')
    .filter({ visible: true })
    .first();
  await edit.locator('[name="observed"]').fill(record.observed);
  await edit.locator('[name="total"]').fill(record.total);
  await edit.locator('[name="confirmed"]').check();
  await edit.getByRole("button", { name: "Record quote" }).click();
  await check(a, "Directory quote recorded");
  assert.match((await post(a, record)).headers().location, /newer/);
  await p.goto(listing);
  await check(p, "₹5,678 total for this search");
  assert.equal(await p.getByText("Confirm reservation").count(), 0);
  await p.goto(listing + "&guests=2");
  await check(p, "Availability unknown");
  assert.match(
    (await post(a, { ...record, observed: stamp(1), soldOut: "yes" })).headers()
      .location,
    /recorded/,
  );
  await p.goto(listing);
  await check(p, "Sold out for this search");
  await post(a, { action: "clearQuote", id: directoryId });
  await p.reload();
  await check(p, "Availability unknown");
  console.log(
    "Directory observation authorization, expiry, replacement, exact matching and removal passed",
  );
  const unit = (
    await pg.query(
      'SELECT r.id,r.hotel FROM "Room" r JOIN "Hotel" h ON h.id=r.hotel WHERE h.name=$1',
      [hotel],
    )
  ).rows[0];
  await pg.query(
    `UPDATE "Room" SET quoted=now()-interval '31 days' WHERE id=$1`,
    [unit.id],
  );
  await p.goto(stays);
  await check(p, "No matching stays");
  const stale = await post(p, {
    action: "reserve",
    arrival: day(0),
    departure: day(1),
    id: unit.id,
    guests: "1",
    rate: "3900",
  });
  assert.match(stale.headers().location, /availability/);
  await pg.query('UPDATE "Room" SET quoted=now() WHERE id=$1', [unit.id]);
  const merchant = randomUUID();
  await pg.query(`UPDATE "User" SET duty='VENDOR' WHERE id=$1`, [ids[2]]);
  const synthetic = "0x" + randomUUID().replaceAll("-", "") + "11111111";
  await pg.query(
    `INSERT INTO "Wallet"(owner,network,address) VALUES($1,'EVM',$2)`,
    [ids[2], synthetic],
  );
  await pg.query(
    `INSERT INTO "Vendor"(id,owner,hotel,brand,identity,description) VALUES($1,$2,$3,'Test vendor','Test','Test')`,
    [merchant, ids[2], unit.hotel],
  );
  await a.request.post(origin + "/actions", {
    headers: { origin },
    form: { action: "vendorVerify", id: merchant, reason: "Synthetic" },
    maxRedirects: 0,
  });
  await p.goto(stays);
  await check(p, "Account-linked payee " + synthetic.slice(0, 6) + "…1111");
  assert.equal(await p.getByText(synthetic, { exact: false }).count(), 0);
  await pg.query('UPDATE "Wallet" SET address=$2 WHERE owner=$1', [
    ids[2],
    synthetic.slice(0, -4) + "2222",
  ]);
  await p.goto(stays);
  await check(p, "Payee unverified");
  await pg.query('DELETE FROM "Wallet" WHERE owner=$1', [ids[2]]);
  await pg.query(
    `INSERT INTO "Wallet"(owner,network,address) VALUES($1,'EVM',$2)`,
    [ids[2], synthetic],
  );
  await p.goto(stays);
  await check(p, "Payee unverified");
  for (const action of ["vendorSuspend", "vendorVerify"])
    await a.request.post(origin + "/actions", {
      headers: { origin },
      form: { action, id: merchant, reason: "New enrollment" },
      maxRedirects: 0,
    });
  await p.goto(stays);
  await check(p, "Account-linked payee " + synthetic.slice(0, 6) + "…1111");
  console.log(
    "Duplicate, directory mismatch, stale quote and wallet replacement checks passed",
  );

  await property.getByText("Edit property").click();
  await property.locator("textarea").fill("Test suite · Balcony and Wi-Fi");
  await property.getByText("Save property").click();
  await check(a, "Property saved");
  await property.getByText(/Suite 1/).click();
  await property.getByText("Pause room").click();
  await check(a, "Availability updated");
  await p.goto(stays);
  await check(p, "No matching stays");
  await property.getByText(/Suite 1/).click();
  await property.getByText("Reopen room").click();
  await check(a, "Availability updated");
  const guest = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  await guest.goto(origin + "/discover?destination=Kyoto");
  await check(guest, "Aman Kyoto");
  await guest.getByText(/Suite 1/).click();
  await check(guest, "Traveller sign in to reserve");
  await shot(guest, "discover");
  await guest.close();
  await p.goto(stays);
  await p.getByText(/Suite 1/).click();
  await check(p, "Breakfast · Lift");
  await check(p, "0.3900 test SOL");
  await fill(p, "requests", "Quiet floor");
  await shot(p, "stays");
  await click(p, "Confirm reservation");
  await check(p, "Reservation confirmed");
  await p.reload();
  await check(p, hotel);
  await shot(p, "bookings");
  const b = (await pg.query('SELECT * FROM "Booking" WHERE owner=$1', [ids[1]]))
    .rows[0];
  assert.equal(b.rate, 3900);
  assert.equal(b.requests, "Quiet floor");
  assert.equal(b.confirmation.totalInr, 3900);
  const photoUrl =
    origin +
    "/property-photo?id=" +
    (await pg.query('SELECT hotel FROM "Room" WHERE id=$1', [b.room])).rows[0]
      .hotel;
  assert.equal(
    (await p.request.get(photoUrl)).headers()["content-type"],
    "image/jpeg",
  );
  await assert.rejects(
    pg.query('UPDATE "Booking" SET confirmation=NULL WHERE id=$1', [b.id]),
    /immutable/,
  );

  assert.equal(
    (await post(other, { action: "cancel", id: b.id })).status(),
    403,
  );
  assert.equal(
    (await post(other, { action: "publish", id: b.room })).status(),
    403,
  );
  for (const offset of [-31, 1]) {
    await pg.query(
      `UPDATE "Room" SET quoted=now()+$2*interval '1 day' WHERE id=$1`,
      [b.room, offset],
    );
    const denied = await post(p, {
      action: "amend",
      id: b.id,
      arrival: day(0),
      departure: day(2),
      guests: "1",
    });
    assert.match(denied.headers().location, /cannot/);
    assert.equal(
      (
        await pg.query(
          'SELECT departure-arrival AS nights FROM "Booking" WHERE id=$1',
          [b.id],
        )
      ).rows[0].nights,
      1,
    );
  }
  await pg.query('UPDATE "Room" SET quoted=now() WHERE id=$1', [b.room]);
  await p.getByText("Change dates or guests").click();
  await fill(p, "departure", day(2));
  await click(p, "Update stay");
  await check(p, "₹7,800");
  await other.goto(stays);
  await check(other, "No matching stays");
  await p.getByText("Cancel reservation").click();
  await click(p, "Confirm cancellation");
  await check(p, "Reservation cancelled");
  assert.deepEqual(
    (await pg.query('SELECT confirmation FROM "Booking" WHERE id=$1', [b.id]))
      .rows[0].confirmation,
    b.confirmation,
  );

  const form = {
    action: "reserve",
    id: b.room,
    guests: "1",
    arrival: day(0),
    departure: day(1),
    rate: "3900",
  };
  for (const patch of [{ guests: "3" }, { rate: "1" }, { arrival: day(2) }])
    await post(p, { ...form, ...patch });
  const count = async () =>
    Number(
      (
        await pg.query(
          `SELECT count(*) FROM "Booking" WHERE room=$1 AND status='Confirmed'`,
          [b.room],
        )
      ).rows[0].count,
    );
  assert.equal(await count(), 0);
  await Promise.all([post(p, form), post(other, form)]);
  assert.equal(await count(), 1);
  await post(p, { ...form, arrival: day(1), departure: day(2) });
  assert.equal(await count(), 2);
  await a.goto(
    origin + "/admin/dashboard?section=Bookings&q=" + encodeURIComponent(hotel),
  );
  await click(a, "Check in guest");
  await check(a, "Reservation checked in");
  await a.goto(
    origin + "/admin/dashboard?section=Bookings&q=" + encodeURIComponent(hotel),
  );
  await click(a, "Check out guest");
  await check(a, "Reservation completed");
  await p.setViewportSize({ width: 360, height: 740 });
  await p.goto(origin + "/dashboard?section=Stays");
  await shot(p, "directory");
  await a.goto(origin + "/admin/dashboard?section=Hotels");
  await property.getByText("Archive hotel").click();
  await check(a, "Hotel archived");
  await p.goto(stays);
  await check(p, "No matching stays");
  console.log(
    "Hotel management, booking, ownership, pricing, availability, concurrency, check-in and checkout passed",
  );
} finally {
  await browser.close();
  await pg.query('DELETE FROM "User" WHERE id=ANY($1::uuid[])', [ids]);
  await pg.query(
    'DELETE FROM "Room" WHERE hotel IN (SELECT id FROM "Hotel" WHERE name=$1)',
    [hotel],
  );
  await pg.query('DELETE FROM "Hotel" WHERE name=$1', [hotel]);
  await pg.end();
}
