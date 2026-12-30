import { audit } from "./release-sample.mjs";
import { workflows } from "./workflows-check.mjs";
import { checkPlanner } from "./planner-check.mjs";
import { testWallets } from "./wallet-test.mjs";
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
  const id = randomUUID();
  await pg.query(
    `INSERT INTO "User"(id,"identitySubject",email,role,status,name,"updatedAt") VALUES($1,$2,$3,$4,'ACTIVE',$5,now())`,
    [id, "test:" + id, name + id.slice(0, 6) + "@voyara.test", role, name],
  );
  ids.push(id);
  return session(id);
}
async function session(id) {
  const token = randomUUID();
  const digest = createHash("sha256").update(token).digest("hex");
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
  await a.goto(origin + "/admin/dashboard", { waitUntil: "networkidle" });
  assert.equal(
    await audit(a, "admin-overview"),
    0,
    "Administrator accessibility failures",
  );
  await admin("Zones");
  assert.equal(await a.getByText("Personal zone").count(), 0);
  const z = await fixture("USER", "Zone");
  z.setDefaultTimeout(5000);
  await z.clock.install();
  await z.goto(origin + "/dashboard?section=Zones");
  await z.evaluate(() =>
    Object.defineProperty(navigator, "geolocation", {
      value: {
        watchPosition(success, fail) {
          window.fix = (latitude) =>
            success({
              timestamp: Date.now(),
              coords: { latitude, longitude: 73.8567, accuracy: 5 },
            });
          window.deny = () => fail({ code: 1 });
          return 0;
        },
        clearWatch(id) {
          window.cleared = id;
        },
      },
    }),
  );
  await z.getByLabel("Manual check").selectOption("Pune");
  await check(z, "Pune centre · Inside");
  await z.getByLabel("Manual check").selectOption("Paris");
  await check(z, "Paris centre · Outside");
  await z.getByLabel("Alert priority").selectOption("Warning");
  const fix = async (lat, ms = 1000) => {
    await z.clock.fastForward(ms);
    await z.evaluate((v) => window.fix(v), lat);
  };
  for (const shape of ["0", "4", "6"]) {
    await z.getByLabel("Boundary").selectOption(shape);
    await click(z, "Start GPS monitoring");
    await fix(18.53);
    await check(z, "Outside");
    await fix(18.5204);
    await check(z, "Warning · Entered");
    await click(z, "Acknowledge");
    await check(z, "Acknowledged");
    await fix(18.5249);
    await check(z, "Boundary uncertain");
    assert.equal(await z.getByText("Warning · Exited").count(), 0);
    await fix(18.5204);
    await fix(18.5204, 31000);
    await fix(18.5204, 31000);
    await check(z, "Dwell · 1 minute");
    await fix(18.53);
    await check(z, "Warning · Exited");
    await click(z, "Stop monitoring");
    await check(z, "Monitoring unavailable");
    assert.equal(await z.evaluate(() => window.cleared), 0);
  }
  await z.clock.fastForward(301000);
  assert.equal(await z.locator(".fence li").count(), 0);
  await click(z, "Start GPS monitoring");
  await z.context().setOffline(true);
  try {
    await check(z, "Offline, local only");
    await fix(18.5204);
    await check(z, "Started inside");
  } finally {
    await z.context().setOffline(false);
  }
  await z.getByText("Offline, local only").waitFor({ state: "hidden" });
  await z.evaluate(() => window.deny());
  await check(z, "Location permission denied");
  await click(z, "Start GPS monitoring");
  await z.clock.fastForward(46000);
  await check(z, "GPS timed out");
  await z.setViewportSize({ width: 390, height: 844 });
  await shot(z, "zones-mobile");
  await z.close();
  console.log(
    "Zone paths, noise, dwell, acknowledgement, expiry, offline and permission loss passed",
  );
  await admin("Nearby");
  assert.equal(
    await a.getByRole("button", { name: "Search nearby" }).count(),
    0,
  );
  await travel("Nearby");
  const api = "https://overpass-api.de/api/interpreter";
  let calls = 0;
  await p.route(api, async (route) => {
    calls++;
    if (calls === 1) return route.fulfill({ status: 503 });
    await route.fulfill({
      json: {
        osm3s: {
          timestamp_osm_base: new Date(
            calls === 2 ? 0 : Date.now(),
          ).toISOString(),
        },
        elements: [
          { lat: 35.006, lon: 135, tags: { name: "Outer", amenity: "clinic" } },
          {
            center: { lat: 35.001, lon: 135 },
            tags: { name: "Inner", amenity: "pharmacy" },
          },
        ],
      },
    });
  });
  await p.evaluate(() =>
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: { getCurrentPosition: (_, fail) => fail() },
    }),
  );
  await click(p, "Use GPS");
  await check(p, "Location unavailable");
  await p.getByLabel("Latitude").fill("35");
  await p.getByLabel("Longitude").fill("135");
  await click(p, "Search nearby");
  await check(p, "Search unavailable");
  await click(p, "Search nearby");
  await check(p, "outdated");
  await click(p, "Search nearby");
  await check(p, "111 m");
  await click(p, "Locate Outer");
  assert.match(
    await p.getByText("Walking directions").getAttribute("href"),
    /35.006/,
  );
  await shot(p, "nearby");
  await p.getByLabel("Radius").selectOption("500");
  assert.equal(await p.getByText("Walking directions").count(), 0);
  await p.evaluate(() =>
    Object.defineProperty(navigator, "geolocation", {
      value: {
        getCurrentPosition: (ok) =>
          ok({ coords: { latitude: 35, longitude: 135 } }),
      },
    }),
  );
  await click(p, "Use GPS");
  await click(p, "Search nearby");
  await check(p, "111 m");
  assert.equal(await p.getByText("Outer", { exact: false }).count(), 0);
  await p.setViewportSize({ width: 390, height: 844 });
  await shot(p, "nearby-mobile");
  await p.setViewportSize({ width: 1366, height: 900 });
  for (const [category, tag] of Object.entries({
    Heritage: "[historic]",
    Attractions: '[tourism="attraction"]',
    Museums: '[tourism="museum"]',
    Lodging: "hotel|hostel",
    Food: "restaurant|cafe",
    Retail: "[shop]",
    Leisure: "[leisure]",
    "Essential services": "hospital|clinic",
  })) {
    await p.getByLabel("Category").selectOption(category);
    const pending = p.waitForRequest(api);
    await click(p, "Search nearby");
    const request = await pending;
    const query = new URLSearchParams(request.postData()).get("data");
    assert.ok(query.includes(tag), category);
    assert.ok(query.includes("585,35.000,135.000"));
    await check(p, "111 m");
  }
  await p.unroute(api);
  console.log(
    "Nearby GPS, fallback, retry, stale data, directions and radius passed",
  );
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
  await checkPlanner({ p, a, other, pg, ids, origin, travel, check, click });
  const vendorPage = await fixture("USER", "Vendor");
  const vendorOwner = ids.at(-1),
    propertyId = randomUUID(),
    unitId = randomUUID();
  await pg.query(`UPDATE "User" SET duty='VENDOR' WHERE id=$1`, [vendorOwner]);
  try {
    await pg.query(
      `INSERT INTO "Hotel"(id,name,address,destination,description,published) VALUES($1,$2,'Test','Kyoto','Test',true)`,
      [propertyId, propertyId],
    );
    await pg.query(
      `INSERT INTO "Room"(id,hotel,label,capacity,rate) VALUES($1,$2,'Test',2,100)`,
      [unitId, propertyId],
    );
    await vendorPage.goto(origin + "/dashboard?section=Vendors");
    await vendorPage.locator("select[name=hotel]").selectOption(propertyId);
    await fill(vendorPage, "brand", "Synthetic vendor");
    await fill(vendorPage, "identity", "Hidden review code");
    await fill(vendorPage, "description", "Local inventory");
    await click(vendorPage, "Register vendor");
    await check(vendorPage, "Pending · Kyoto");
    const vendorId = (
      await pg.query('SELECT id FROM "Vendor" WHERE owner=$1', [vendorOwner])
    ).rows[0].id;
    const review = { id: vendorId, action: "vendorVerify", reason: "Checked" };
    assert.equal((await post(vendorPage, review)).status(), 403);
    await admin("Vendors");
    await check(a, "Hidden review code");
    await fill(a, "reason", "Checked");
    await click(a, "Verify vendor");
    await check(a, "Verified · Kyoto");
    const metadata = origin + "/api/metadata?hotel=" + propertyId;
    const published = await p.request.get(metadata);
    assert.match(published.headers()["x-content-cid"], /^bafkrei/);
    const path = published.headers()["x-ipfs-path"];
    assert.equal(path, "/ipfs/" + published.headers()["x-content-cid"]);
    const raw = await p.request.get(origin + path);
    assert.equal(raw.status(), 200);
    assert.deepEqual(await raw.body(), await published.body());
    assert.equal(
      (await p.request.get(origin + "/ipfs/malformed")).status(),
      400,
    );
    const pinned = metadata + "&cid=" + published.headers()["x-content-cid"];
    assert.equal((await p.request.get(pinned)).status(), 200);
    assert.equal(
      (
        await p.request.get(origin + "/api/metadata?hotel=" + randomUUID())
      ).status(),
      404,
    );

    assert.equal((await p.request.get(metadata + "&cid=wrong")).status(), 410);
    assert.ok(!(await published.text()).includes("Hidden review code"));

    const stayId = (
      await pg.query(
        `INSERT INTO "Booking"(owner,room,arrival,departure,guests,rate,status) VALUES($1,$2,CURRENT_DATE-2,CURRENT_DATE-1,1,100,'Completed') RETURNING id`,
        [ids[0], unitId],
      )
    ).rows[0].id;
    if (process.env.TEST_PASSPORT === "1") {
      const replay = (page) =>
        page.request.post(origin + "/api/escrow", {
          headers: { origin },
          data: { id: stayId, amount: 999 },
        });
      assert.equal((await replay(other)).status(), 403);
      await travel("Bookings");
      await p.getByText("Local escrow replay").click();
      await click(p, "Run escrow replay");
      await p
        .getByText("Verified local payout · 100 test wei")
        .waitFor({ timeout: 48000 });
      const result = await (await replay(p)).json();
      assert.equal(result.payout, 100);
      await check(p, result.hash);
      console.log(
        "Booking ownership, escrow replay and event reconciliation passed",
      );
    }
    await travel("Vendors");
    await check(p, "Synthetic vendor");
    assert.equal(
      await p.getByText("Hidden review code", { exact: false }).count(),
      0,
    );
    await workflows({
      p,
      other,
      a,
      pg,
      ids,
      origin,
      post,
      travel,
      check,
      stayId,
      unitId,
    });
    await travel("Vendors");
    const splitReplay = () =>
      p.request.post(origin + "/api/escrow", {
        headers: { origin },
        data: { id: stayId, payout: 999 },
      });
    if (process.env.TEST_PASSPORT === "1") {
      const receipt = await (await splitReplay()).json();
      assert.equal(receipt.refund, 60);
      assert.equal(receipt.payout, 40);
      console.log("Dispute reconciliation passed on Anvil");
    }
    const img = (
      await pg.query(
        "UPDATE \"Evidence\" SET created=now()-interval '31 days' WHERE owner=$1 RETURNING id",
        [ids[0]],
      )
    ).rows[0];
    assert.equal(
      (await p.request.get(origin + "/api/evidence?id=" + img.id)).status(),
      404,
    );
    const rating = {
      action: "vendorRate",
      id: vendorId,
      booking: stayId,
      stars: "4",
    };
    assert.equal((await post(other, rating)).status(), 403);
    await p.locator("select[name=stars]").selectOption("4");
    await click(p, "Rate stay");
    await check(p, "4.0 / 5");
    assert.equal((await post(p, rating)).status(), 403);
    await fill(a, "reason", "Review required");
    await click(a, "Suspend vendor");
    await check(a, "Suspended · Kyoto");
    assert.equal((await p.request.get(origin + path)).status(), 410);
    assert.equal((await p.request.get(pinned)).status(), 410);

    assert.equal((await splitReplay()).status(), 403);
    await travel("Vendors");
    assert.equal(await p.getByText("Synthetic vendor").count(), 0);
    console.log(
      "Vendor verification, rating ownership, replay and suspension passed",
    );
  } finally {
    await pg.query('DELETE FROM "Vendor" WHERE owner=$1', [vendorOwner]);
    await pg.query('DELETE FROM "Booking" WHERE room=$1', [unitId]);
    await pg.query('DELETE FROM "Room" WHERE id=$1', [unitId]);
    await pg.query('DELETE FROM "Hotel" WHERE id=$1', [propertyId]);
  }
  const officer = await fixture("USER", "Officer");
  const officerId = ids.at(-1);
  await pg.query(`UPDATE "User" SET duty='OFFICER' WHERE id=$1`, [officerId]);
  await travel("Complaints");
  for (const name of ["contact", "location", "description", "evidence"])
    await fill(p, name, "Synthetic " + name);
  await click(p, "Submit local complaint");
  await check(p, "Local blockchain receipt");
  const caseId = (
    await pg.query('SELECT id FROM "Complaint" WHERE owner=$1', [ids[0]])
  ).rows[0].id;
  const act = (actor, action, note = "") =>
    post(actor, { id: caseId, action, note, section: "Complaints" });
  assert.equal((await act(other, "caseComment", "test")).status(), 403);
  assert.equal((await act(officer, "caseAccept")).status(), 403);
  await admin("Complaints");
  await a.locator("select[name=officer]").selectOption(officerId);
  await click(a, "Assign officer");
  await check(a, "Case · Assigned");
  await officer.goto(origin + "/dashboard?section=Complaints");
  await click(officer, "Accept");
  await check(officer, "Case · Accepted");
  await travel("Complaints");
  await fill(p, "note", "Synthetic update");
  await click(p, "Comment");
  await check(p, "Synthetic update");
  await click(p, "Escalate");
  await check(p, "My complaint · Escalated");
  assert.equal((await act(officer, "caseClose")).status(), 403);
  await act(officer, "caseClose", "Resolved locally");
  await travel("Complaints");
  await check(p, "My complaint · Closed");
  assert.equal((await act(p, "caseComment", "after closure")).status(), 403);
  await p.getByText("Local blockchain receipt", { exact: true }).click();
  await click(p, "Verify receipt");
  await check(p, "Original filing verified");
  await pg.query('UPDATE "Complaint" SET description=$1 WHERE id=$2', [
    "Altered",
    caseId,
  ]);
  assert.match((await act(p, "caseVerify")).headers().location, /mismatch/);
  console.log(
    "Local e-FIR privacy, handoff, terminal state and on-chain mismatch checks passed",
  );
  const history = {
    action: "addMonth",
    section: "Safety",
    period: "2020-03",
    city: "Pune",
    source: "https://example.test/statistics",
    license: "https://example.test/license",
    NW: "0",
    E: "34",
    reviewed: "yes",
  };
  assert.equal((await post(p, history)).status(), 403);
  for (const bad of [
    { period: "3000-01" },
    { source: "javascript:alert(1)" },
    { reviewed: "" },
    { E: "-1" },
    { NW: "", E: "" },
  ]) {
    assert.match(
      (await post(a, { ...history, ...bad })).headers().location,
      /Please/,
    );
  }
  assert.match((await post(a, history)).headers().location, /published/);
  assert.match((await post(a, history)).headers().location, /already/);
  assert.match(
    (await post(a, { ...history, period: "2020-02", E: "12" })).headers()
      .location,
    /published/,
  );
  await travel("Safety");
  await click(p, "Confirm city");
  await check(p, "2 of 9 sectors covered");
  await p.getByLabel("Reporting month").selectOption({ label: "2020-02" });
  await check(p, "12 reports in covered sectors");
  assert.equal(
    await p.getByRole("link", { name: /Dataset ·/ }).getAttribute("href"),
    history.source,
  );
  await p.getByLabel("Reporting month").selectOption({ label: "2020-03" });
  await check(p, "34 reports in covered sectors");
  assert.deepEqual(await p.locator(".history-grid strong").allTextContents(), [
    "0",
    "—",
    "—",
    "—",
    "—",
    "34",
    "—",
    "—",
    "—",
  ]);
  assert.equal(await p.locator(".urgent").count(), 0);
  await p.locator(".brief-tools select").first().selectOption("Kyoto");
  await click(p, "Confirm city");
  assert.equal(await p.locator(".history-grid").count(), 0);
  await admin("Safety");
  await click(a, "Confirm city");
  await click(a, "Withdraw 2020-03 counts");
  await check(a, "Historical counts withdrawn");
  await click(a, "Confirm city");
  await click(a, "Withdraw 2020-02 counts");
  await check(a, "Historical counts withdrawn");
  console.log(
    "Historical sector counts, consent, isolation, duplicate and withdrawal checks passed",
  );
  const report = {
    action: "publishAdvisory",
    section: "Safety",
    city: "Pune",
    sector: "Centre",
    category: "Crime",
    headline: "Synthetic notice",
    source: "https://example.test/news",
    reported: new Date(Date.now() - 60000).toISOString().slice(0, 16),
    reviewed: "yes",
    critical: "yes",
  };
  assert.equal((await post(p, report)).status(), 403);
  assert.match(
    (await post(a, { ...report, source: "javascript:void(0)" })).headers()
      .location,
    /Please/,
  );
  assert.match((await post(a, report)).headers().location, /published/);
  assert.match(
    (
      await post(a, {
        ...report,
        source: report.source + "?utm_source=example#story",
      })
    ).headers().location,
    /already/,
  );
  assert.match(
    (await post(a, { ...report, reported: "2026-02-30T12:00" })).headers()
      .location,
    /Please/,
  );
  await post(a, {
    ...report,
    headline: "Older notice",
    reported: new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 16),
  });
  await travel("Safety");
  await p.evaluate(() =>
    Object.defineProperty(navigator, "geolocation", {
      value: { getCurrentPosition: (_, fail) => fail() },
    }),
  );
  const cityFeed = async (city) =>
    (
      await (await p.request.get(origin + "/api/alerts?city=" + city)).json()
    ).filter((e) => e.section === "Safety");
  assert.equal((await cityFeed("Pune")).length, 1);
  assert.equal((await cityFeed("Paris")).length, 0);
  await click(p, "Suggest from GPS");
  await check(p, "Location unavailable");
  await p.evaluate(() => {
    navigator.geolocation.getCurrentPosition = (ok) =>
      ok({ coords: { latitude: 48.8566, longitude: 2.3522, accuracy: 25 } });
  });
  await click(p, "Suggest from GPS");
  await check(p, "Approximate match");
  const area = p.locator(".brief-tools select").first();
  assert.equal(await area.inputValue(), "Paris");
  assert.equal(await p.locator(".sectors").count(), 0);
  await click(p, "Confirm city");
  await check(p, "Current conditions unknown");
  await p.evaluate(() => {
    navigator.geolocation.getCurrentPosition = (ok) =>
      ok({
        coords: { latitude: 18.5204, longitude: 73.8567, accuracy: 20000 },
      });
  });
  await click(p, "Suggest from GPS");
  await check(p, "Location unavailable");
  await area.selectOption("Pune");
  await click(p, "Confirm city");
  await check(p, "Critical · Synthetic notice");
  assert.equal(await p.locator(".sectors strong").nth(4).innerText(), "1");
  await p.getByLabel("Period").selectOption("7");
  await check(p, "Older notice");
  assert.equal(await p.locator(".sectors strong").nth(4).innerText(), "2");
  await p.getByLabel("Topic").selectOption("Health");
  await check(p, "No matching reports");
  await admin("Safety");
  await click(a, "Confirm city");
  await click(a, "Withdraw report");
  await check(a, "Report withdrawn.");
  await travel("Safety");
  await click(p, "Confirm city");
  await check(p, "Current conditions unknown");
  await p.getByLabel("Period").selectOption("7");
  await check(p, "Historical");
  assert.equal(await p.locator(".urgent").count(), 0);
  console.log(
    "Advisory authorization, source validation, sector counts, filters, withdrawal and stale data passed",
  );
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
  const operator = await fixture("USER", "Operator");
  const operatorId = ids.at(-1);
  await pg.query(`UPDATE "User" SET duty='OPERATOR' WHERE id=$1`, [operatorId]);
  await travel("Help");
  await check(p, "Call Local contact");
  await p.evaluate(() =>
    Object.defineProperty(navigator, "geolocation", {
      value: {
        getCurrentPosition: (ok) =>
          ok({ coords: { latitude: 18.5, longitude: 73.9 } }),
      },
    }),
  );
  await click(p, "Attach GPS once");
  await check(p, "Remove GPS point");
  await click(p, "Queue local report");
  await check(p, "Panic · Queued");
  const alerts = origin + "/api/alerts";
  const event = (await (await p.request.get(alerts)).json()).find(
    (e) => e.section === "Help",
  ).event;
  const read = (page) =>
    page.request.post(alerts, { headers: { origin }, data: { event } });
  assert.equal((await read(other)).status(), 403);
  assert.equal((await read(p)).status(), 204);
  assert.ok(
    (await (await p.request.get(alerts)).json()).find((e) => e.event === event)
      .seen,
  );
  await p.route(alerts + "?*", (route) => route.abort(), { times: 1 });
  await travel("Alerts");
  await check(p, "Disconnected. Retrying");
  await p
    .getByText("Panic · Queued", { exact: false })
    .first()
    .waitFor({ timeout: 18000 });
  console.log("Alert retry after disconnection passed");

  assert.equal((await read(p)).status(), 204);
  assert.equal(
    (
      await pg.query(
        'SELECT count(*)::int n FROM "AlertRead" WHERE owner=$1 AND event=$2',
        [ids[0], event],
      )
    ).rows[0].n,
    1,
  );
  await travel("Help");

  const incident = (
    await pg.query('SELECT id FROM "Incident" WHERE owner=$1', [ids[0]])
  ).rows[0].id;
  const evidencePanel = p
    .locator("details")
    .filter({
      has: p.locator("input[name=kind][value=incident]"),
    })
    .last();
  await evidencePanel.locator("summary").click();
  const consentPhoto = evidencePanel.getByRole("checkbox");
  assert.equal(await consentPhoto.isChecked(), false);
  const sample = await p.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    canvas.getContext("2d").fillRect(0, 0, 32, 32);
    return canvas.toDataURL().split(",")[1];
  });
  await evidencePanel.locator("input[name=image]").setInputFiles({
    name: "synthetic.png",
    mimeType: "image/png",
    buffer: Buffer.from(sample, "base64"),
  });
  assert.equal(await evidencePanel.getByRole("status").textContent(), "");
  await consentPhoto.check();
  await check(evidencePanel, "Insufficient image detail.");
  await consentPhoto.uncheck();
  assert.equal(await evidencePanel.getByRole("status").textContent(), "");
  const countImages = async () =>
    (await pg.query('SELECT id FROM "Evidence" WHERE incident=$1', [incident]))
      .rows;
  assert.equal((await countImages()).length, 0);
  await click(evidencePanel, "Attach private image");
  await check(p, "Evidence attached.");
  const [attached] = await countImages();
  const imageUrl = origin + "/api/evidence?id=" + attached.id;
  assert.equal((await other.request.get(imageUrl)).status(), 404);
  assert.equal((await p.request.get(imageUrl)).status(), 200);
  console.log("Incident photo consent, private upload and isolation passed");
  const transition = (actor, action) =>
    post(actor, { id: incident, action, operator: operatorId });
  assert.equal((await transition(operator, "acknowledge")).status(), 403);
  assert.equal((await transition(other, "dispatch")).status(), 403);
  await click(p, "Escalate");
  await check(p, "Panic · Queued · Escalated");
  await admin("Help");
  await a.locator("select[name=operator]").selectOption(operatorId);
  await click(a, "Assign operator");
  await check(a, "Panic · Assigned");
  assert.equal((await transition(operator, "resolve")).status(), 403);
  await operator.goto(origin + "/dashboard?section=Help");
  await check(operator, "18.50000,73.90000");
  await p.waitForFunction(async () =>
    (await (await fetch("/api/alerts")).json()).some((e) =>
      e.title.includes("Delivered to local desk"),
    ),
  );
  assert.equal((await transition(other, "delivered")).status(), 403);
  const delivery = (
    await pg.query(
      'SELECT delivered,acknowledged FROM "Incident" WHERE id=$1',
      [incident],
    )
  ).rows[0];
  assert.ok(delivery.delivered);
  assert.equal(delivery.acknowledged, null);
  await click(operator, "Acknowledge");
  await check(operator, "Operator acknowledged");
  await travel("Help");
  await check(p, "Operator acknowledged");
  await click(p, "Remove location");
  await check(p, "Report updated");
  await click(operator, "Resolve");
  await travel("Help");
  await check(p, "Panic · Resolved");
  await travel("Planner");
  await p
    .locator(".planner summary")
    .filter({ hasText: "Panic" })
    .first()
    .click();
  const timeline = p.getByRole("list", { name: "Incident history" });
  await check(timeline, "Delivered to local desk");
  await check(timeline, "Operator acknowledged");
  await check(timeline, "Resolved");
  const draft = p
    .getByRole("textbox", { name: "Editable complaint draft" })
    .first();
  assert.match(await draft.inputValue(), /panic incident/i);
  const complaints = async () =>
    Number(
      (
        await pg.query('SELECT count(*) AS n FROM "Complaint" WHERE owner=$1', [
          ids[0],
        ])
      ).rows[0].n,
    );
  const before = await complaints();
  await draft.fill("Unsubmitted test draft");
  assert.equal(await complaints(), before);
  await travel("Help");
  assert.equal(await p.getByText("18.50000,73.90000").count(), 0);
  console.log(
    "Incident dispatch, operator scope, escalation, location removal and resolution passed",
  );
  await travel("Account");
  await fill(p, "name", "Riley");
  await p.locator("select[name=zone]").selectOption("UTC");
  await click(p, "Save profile");
  await check(p, "Changes saved");
  assert.equal(await p.locator("select[name=zone]").inputValue(), "UTC");
  const extra = await session(ids[0]);
  await travel("Account");
  await click(p, "Sign out session");
  await check(p, "Session signed out");
  await extra.goto(origin + "/dashboard");
  assert.equal(new URL(extra.url()).pathname, "/login");
  const own = (
    await pg.query('SELECT handle FROM "Session" WHERE "userId"=$1', [ids[0]])
  ).rows[0].handle;
  for (const actor of [p, other])
    assert.equal(
      (await post(actor, { action: "endSession", id: own })).status(),
      403,
    );
  await shot(p, "account-light");
  await testWallets(origin, p, other, a);
  if (process.env.TEST_PASSPORT === "1") {
    const { Wallet } = await import("ethers");
    await pg.query(
      `INSERT INTO "Wallet"(owner,network,address) VALUES ($1,'EVM',$2)`,
      [ids[0], Wallet.createRandom().address],
    );
    await pg.query(
      `UPDATE "Trip" SET start=CURRENT_DATE,finish=CURRENT_DATE+5 WHERE owner=$1`,
      [ids[0]],
    );
    await travel("Passport");
    await click(p, "Issue or renew");
    await check(p, "Passport issued.");
    await click(p, "Show one-time QR");
    await p
      .locator(".visit svg[role=img],.visit svg:has(title)")
      .first()
      .waitFor();
    await shot(p, "passport-light");
    const qrImage = await p.locator(".visit-code").screenshot();
    const code = await p.locator(".manual-code").innerText();
    const verify = (actor, value) =>
      actor.request.post(origin + "/api/verify", {
        headers: { origin },
        data: { action: "check", code: value },
      });
    assert.equal((await verify(a, code)).status(), 403);
    assert.equal((await verify(other, code)).status(), 403);
    const verifier = await fixture("USER", "Verifier");
    await pg.query(`UPDATE "User" SET duty='VERIFIER' WHERE id=$1`, [
      ids.at(-1),
    ]);
    await verifier.goto(origin + "/dashboard?section=Verify");
    let sent = 0;
    verifier.on("request", (r) => {
      if (r.url() === origin + "/api/verify") sent++;
    });
    await verifier
      .getByLabel("Single-use code")
      .fill("https://example.test/unsupported");
    await verifier.getByRole("button", { name: "Check visit" }).click();
    await check(verifier, "Unsupported code");
    assert.equal(sent, 0);
    assert.equal(await verifier.getByLabel("Single-use code").inputValue(), "");
    for (const [shape, expected] of [
      [
        { name: "Fixture", validUntil: "2010-01-01", txHash: "example" },
        "The stated expiry has passed",
      ],
      [
        {
          fullName: "Fixture",
          visitEndDate: "2090-01-01",
          transactionHash: "example",
        },
        "Legacy visit recognized. Unverified",
      ],
      [{ name: "Fixture", txHash: "example" }, "Unsupported code"],
    ]) {
      const input = verifier.getByLabel("Single-use code");
      await input.fill(
        JSON.stringify({ id: "synthetic", idNumber: "synthetic", ...shape }),
      );
      await click(verifier, "Check visit");
      await check(verifier, expected);
      assert.equal(await input.inputValue(), "");
      assert.equal(sent, 0);
    }
    await verifier.evaluate(async (png) => {
      const img = new Image();
      img.src = "data:image/png;base64," + png;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      Object.defineProperty(navigator, "mediaDevices", {
        value: {
          getUserMedia: async () => {
            const stream = canvas.captureStream(10);
            window.mockTrack = stream.getVideoTracks()[0];
            const timer = setInterval(() => {
              if (window.mockTrack.readyState === "ended") clearInterval(timer);
              else ctx.drawImage(img, 0, 0);
            }, 50);
            return stream;
          },
        },
      });
    }, qrImage.toString("base64"));
    await click(verifier, "Use camera");
    await verifier.waitForFunction(
      () => document.querySelector("video")?.currentTime > 0,
    );
    await click(verifier, "Scan frame");
    await verifier.waitForFunction(() =>
      document
        .querySelector("input[required]")
        ?.value.startsWith("voyara:check:v1:"),
    );
    await verifier.waitForFunction(
      () => window.mockTrack.readyState === "ended",
    );
    await verifier.locator("input[type=file]").setInputFiles({
      name: "visit.png",
      mimeType: "image/png",
      buffer: qrImage,
    });
    await verifier.waitForFunction(() =>
      document
        .querySelector("input[required]")
        ?.value.startsWith("voyara:check:v1:"),
    );
    const manualRef = (
      await pg.query('SELECT ref FROM "Passport" WHERE owner=$1', [ids[0]])
    ).rows[0].ref;
    const receipt = verifier.getByLabel("Visit reference");
    await receipt.fill("0x" + "0".repeat(64));
    await click(verifier, "Check visit");
    await check(verifier, "Not verified.");
    await receipt.fill(manualRef);
    await verifier.getByLabel("Single-use code").fill(code);
    await click(verifier, "Check visit");
    await check(verifier, "Active visit confirmed.");
    await receipt.fill("");
    const audit = await pg.query(
      `SELECT action FROM "Event" WHERE owner=$1 AND actor='Access desk'`,
      [ids.at(-1)],
    );
    assert.ok(audit.rows.some((r) => r.action === "visit accepted"));
    assert.ok(audit.rows.some((r) => r.action === "visit rejected"));
    assert.ok(
      audit.rows.every(
        (r) => !r.action.includes(manualRef) && !r.action.includes(code),
      ),
    );
    assert.deepEqual(await (await verify(verifier, code)).json(), {
      valid: false,
    });
    await click(p, "Replace code");
    await p.locator(".manual-code").waitFor();
    const once = await p.locator(".manual-code").innerText();
    const results = await Promise.all([
      verify(verifier, once),
      verify(verifier, once),
    ]);
    assert.deepEqual(
      (await Promise.all(results.map((r) => r.json())))
        .map((r) => r.valid)
        .sort(),
      [false, true],
    );
    await click(p, "Replace code");
    await p.locator(".manual-code").waitFor();
    const expired = await p.locator(".manual-code").innerText();
    await pg.query(
      `UPDATE "Passport" SET deadline=now()-interval '1 second' WHERE owner=$1`,
      [ids[0]],
    );
    assert.deepEqual(await (await verify(verifier, expired)).json(), {
      valid: false,
    });
    await travel("Planner");
    await p.getByLabel("Allow one local photo check").check();
    await p.getByLabel("Check a photo").setInputFiles({
      name: "receipt.png",
      mimeType: "image/png",
      buffer: qrImage,
    });
    await check(p, "QR detected.");
    assert.equal(await p.getByText(code, { exact: false }).count(), 0);
    await travel("Passport");
    console.log(
      "Reference matching, private audit, QR detection, atomic replay and expiry passed",
    );
    const desk = await fixture("USER", "Issuer");
    await pg.query(`UPDATE "User" SET duty='ISSUER' WHERE id=$1`, [ids.at(-1)]);
    await desk.goto(origin + "/dashboard?section=Verify");
    async function presentZone(purpose) {
      await p.getByLabel("Code purpose").selectOption(purpose);
      await click(p, "Show one-time QR");
      return p.locator(".manual-code").innerText();
    }
    const grant = await presentZone("grant");
    assert.equal(
      (
        await verifier.request.post(origin + "/api/verify", {
          headers: { origin },
          data: { action: "check", code: grant, purpose: "grant" },
        })
      ).status(),
      403,
    );
    assert.deepEqual(await (await verify(verifier, grant)).json(), {
      valid: false,
    });
    await desk.getByLabel("Single-use code").fill(grant);
    await click(desk, "Issue pass");
    await check(desk, "Zone pass issued.");
    await p.reload();
    assert.match(
      await p
        .locator("option:checked")
        .filter({ hasText: "min remaining" })
        .innerText(),
      /min remaining/,
    );
    await verifier.getByLabel("Purpose").selectOption("checkpoint");
    await verifier
      .getByLabel("Single-use code")
      .fill(await presentZone("checkpoint"));
    await click(verifier, "Check visit");
    await check(verifier, "Zone access confirmed.");
    await desk.getByLabel("Purpose").selectOption("withdrawPass");
    await desk
      .getByLabel("Single-use code")
      .fill(await presentZone("withdrawPass"));
    await click(desk, "Revoke pass");
    await check(desk, "Zone pass revoked.");
    await verifier
      .getByLabel("Single-use code")
      .fill(await presentZone("checkpoint"));
    await click(verifier, "Check visit");
    await check(verifier, "Not verified.");
    console.log(
      "Zone issue, purpose isolation, checkpoint and revocation passed",
    );
    async function zoneDesk(duty) {
      await fixture("USER", duty);
      const id = ids.at(-1);
      await post(a, { action: "assign", id, duty, accessZone: "2" });
      return session(id);
    }
    const desk2 = await zoneDesk("ISSUER"),
      gate2 = await zoneDesk("VERIFIER");
    await p.getByLabel("Access zone").selectOption("2");
    for (const [purpose, wrong, right] of [
      ["grant", desk, desk2],
      ["checkpoint", verifier, gate2],
    ]) {
      const code = await presentZone(purpose);
      for (const actor of [wrong, right]) {
        const response = await actor.request.post(origin + "/api/verify", {
          headers: { origin },
          data: { action: "check", purpose, code, accessZone: 2 },
        });
        assert.equal((await response.json()).valid, actor === right);
      }
    }
    await p.reload();
    assert.match(
      await p.getByLabel("Access zone").innerText(),
      /Zone 1 · Revoked/,
    );
    assert.match(
      await p.getByLabel("Access zone").innerText(),
      /Zone 2 · [0-9]+ min remaining/,
    );
    console.log("Independent zone assignment and checkpoint isolation passed");
    const second = await session(ids[0]);
    await second.goto(origin + "/dashboard?section=Passport");
    await check(second, "Explore local receipt");
    const ref = (
      await pg.query('SELECT ref FROM "Passport" WHERE owner=$1', [ids[0]])
    ).rows[0].ref;
    for (const actor of [other, a])
      assert.equal(
        (
          await actor.request.post(origin + "/api/passport", {
            headers: { origin },
            form: { action: "revoke", ref },
            maxRedirects: 0,
          })
        ).status(),
        403,
      );
    await click(p, "Issue or renew");
    await check(p, "Extend the trip");
    await pg.query('UPDATE "Trip" SET finish=finish+1 WHERE owner=$1', [
      ids[0],
    ]);
    await click(p, "Issue or renew");
    await check(p, "Passport renewed.");
    await second.reload();
    await second.getByText("revoked", { exact: true }).waitFor();
    await p.setViewportSize({ width: 390, height: 844 });
    await click(p, "Dark mode");
    await click(p, "Show one-time QR");
    const qr = p.locator(".visit-code");
    assert.ok((await qr.boundingBox()).width >= 160);
    await shot(p, "passport-dark");
    await p.getByText("Explore local receipt").first().click();
    await p.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text) => {
            window.copied = text;
          },
          readText: async () => window.copied,
        },
      }),
    );
    await click(p, "Copy reference");
    await check(p, "Reference copied.");
    const copied = await p.evaluate(() => navigator.clipboard.readText());
    assert.match(copied, /^0x[0-9a-f]{64}$/);
    const issued = (
      await pg.query('SELECT hash FROM "Passport" WHERE ref=$1', [copied])
    ).rows[0];
    await pg.query('UPDATE "Passport" SET hash=$1 WHERE ref=$2', [
      "0x" + "0".repeat(64),
      copied,
    ]);
    await second.reload();
    await check(second, "unverified");
    assert.equal(await second.locator(".visit-code").count(), 0);
    await pg.query('UPDATE "Passport" SET hash=$1 WHERE ref=$2', [
      issued.hash,
      copied,
    ]);
    await p.getByText("Revoke passport", { exact: true }).click();
    await click(p, "Confirm revocation");
    await check(p, "Passport revoked.");
    assert.equal(await p.getByText("revoked", { exact: true }).count(), 2);
    await click(p, "Light mode");
    await p.setViewportSize({ width: 1366, height: 900 });
    await pg.query('DELETE FROM "Session" WHERE "userId"=$1 AND handle<>$2', [
      ids[0],
      own,
    ]);
    console.log(
      "Local visit receipt, duplicate, renewal, cross-session status and revocation passed",
    );
  }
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
  await shot(a, "access-desktop");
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
  const id = ids[0];
  const assign = (actor, duty) => post(actor, { action: "assign", id, duty });
  const state = async () =>
    (await pg.query('SELECT duty,status,name FROM "User" WHERE id=$1', [id]))
      .rows[0];
  assert.equal((await assign(a, "ADMIN")).status(), 403);
  assert.equal(
    (await post(a, { action: "erase", id, confirm: "ERASE" })).status(),
    403,
  );
  let personPage = await session(id);
  for (const duty of [
    "VERIFIER",
    "ISSUER",
    "VENDOR",
    "OPERATOR",
    "OFFICER",
    "AUDITOR",
    "NONE",
  ]) {
    assert.equal((await assign(personPage, "AUDITOR")).status(), 403);
    await assign(a, duty);
    assert.equal((await state()).duty, duty === "NONE" ? null : duty);
    await personPage.goto(origin + "/dashboard");
    assert.equal(new URL(personPage.url()).pathname, "/login");
    personPage = await session(id);
    await personPage.goto(origin + "/dashboard?section=Account");
    assert.equal(
      await personPage.getByText("Redacted activity").count(),
      duty === "AUDITOR" ? 1 : 0,
    );
    if (duty === "AUDITOR") {
      await check(personPage, "events");
      await personPage.setViewportSize({ width: 390, height: 844 });
      await click(personPage, "Dark mode");
      await shot(personPage, "auditor-dark");
    }
    assert.equal(
      (await post(personPage, { action: "suspend", id: ids[2] })).status(),
      403,
    );
  }
  const request = { action: "requestDeletion", confirm: "DELETE" };
  assert.equal(
    (await post(personPage, { ...request, id: ids[2] })).status(),
    403,
  );
  assert.equal((await post(a, request)).status(), 403);
  const room = randomUUID();
  try {
    await pg.query(
      `INSERT INTO "Room"(id,hotel,label,capacity,rate) SELECT $1,id,$2,2,100 FROM "Hotel" LIMIT 1`,
      [room, room],
    );
    await pg.query(
      `INSERT INTO "Booking"(owner,room,arrival,departure,guests,rate) VALUES($1,$2,CURRENT_DATE+1,CURRENT_DATE+2,1,100)`,
      [id, room],
    );
    await post(personPage, request);
    assert.equal((await state()).status, "ACTIVE");
    await pg.query(`UPDATE "Booking" SET status='Cancelled' WHERE room=$1`, [
      room,
    ]);
    await personPage
      .getByText("Request account deletion")
      .click({ timeout: 15000 });
    await fill(personPage, "confirm", "DELETE");
    await click(personPage, "Request deletion");
    await check(personPage, "Deletion requested.");
    assert.equal((await state()).status, "DELETION_REQUESTED");
    assert.equal(
      (await pg.query('SELECT 1 FROM "Session" WHERE "userId"=$1', [id]))
        .rowCount,
      0,
    );
    await post(a, { action: "erase", id, confirm: "ERASE" });
    assert.deepEqual(await state(), {
      duty: null,
      status: "DELETED",
      name: "",
    });
    for (const table of ["Ticket", "Booking"])
      assert.equal(
        (await pg.query('SELECT 1 FROM "' + table + '" WHERE owner=$1', [id]))
          .rowCount,
        0,
      );
  } finally {
    await pg.query('DELETE FROM "Booking" WHERE room=$1', [room]);
    await pg.query('DELETE FROM "Room" WHERE id=$1', [room]);
  }
  console.log("Dashboard workflows passed");
} finally {
  await browser.close();
  await pg.query('DELETE FROM "Advisory" WHERE author=ANY($1::uuid[])', [ids]);
  await pg.query('DELETE FROM "User" WHERE id=ANY($1::uuid[])', [ids]);
  await pg.end();
}
