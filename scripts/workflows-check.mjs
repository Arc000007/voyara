import assert from "node:assert/strict";
export async function workflows({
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
}) {
  const open = { action: "openDispute", id: stayId, reason: "Test issue" };
  assert.equal((await post(other, open)).status(), 403);
  await post(p, open);
  const d = (
    await pg.query('SELECT * FROM "Dispute" WHERE booking=$1', [stayId])
  ).rows[0];
  await travel("Disputes");
  await check(p, "Test issue");
  const image = await p.screenshot();
  const attach = (page) =>
    page.request.post(origin + "/api/evidence", {
      headers: { origin },
      multipart: {
        kind: "dispute",
        id: d.id,
        image: { name: "test.png", mimeType: "image/png", buffer: image },
      },
      maxRedirects: 0,
    });
  assert.equal((await attach(other)).status(), 404);
  assert.equal((await attach(p)).status(), 303);
  const evidence = (
    await pg.query('SELECT id FROM "Evidence" WHERE dispute=$1', [d.id])
  ).rows[0];
  const file = origin + "/api/evidence?id=" + evidence.id;
  assert.equal((await other.request.get(file)).status(), 404);
  assert.equal((await a.request.get(file)).status(), 200);
  const split = {
    action: "resolveDispute",
    id: d.id,
    refund: "60",
    decision: "Test",
  };
  assert.equal((await post(p, split)).status(), 403);
  assert.equal((await post(a, split)).status(), 303);
  assert.equal((await post(a, split)).status(), 403);
  assert.equal(
    (await pg.query('SELECT payout FROM "Dispute" WHERE id=$1', [d.id])).rows[0]
      .payout,
    40,
  );
  console.log(
    "Dispute isolation, image protection and final settlement passed",
  );
  const b = (
    await pg.query(
      `INSERT INTO "Booking"(owner,room,arrival,departure,guests,rate) VALUES($1,$2,CURRENT_DATE+10,CURRENT_DATE+12,1,100) RETURNING id AS booking,arrival::text,departure::text`,
      [ids[0], unitId],
    )
  ).rows[0];
  const market = (page, action, extra = {}) =>
    page.request.post(origin + "/api/market", {
      headers: { origin },
      form: { ...b, guests: "1", action, ...extra },
      maxRedirects: 0,
    });
  await market(p, "claim");
  await market(other, "claim");
  assert.equal((await market(a, "claim")).status(), 403);
  await market(p, "claim");
  await market(p, "favorite", { city: "Kyoto" });
  await market(p, "deposit", { city: "Kyoto", amount: "500" });
  await market(p, "remove", { city: "Kyoto", amount: "600" });
  assert.equal(
    (
      await pg.query('SELECT balance FROM "MarketWallet" WHERE owner=$1', [
        ids[0],
      ])
    ).rows[0].balance,
    9500,
  );
  await travel("Market");
  await check(p, "Pool leaderboard");
  await check(p, "500 deposited · Illustrative APR");
  await market(p, "remove", { city: "Kyoto", amount: "500" });
  await market(p, "checkout", { amount: "200", outcome: "decline" });
  await market(p, "checkout", { amount: "1", outcome: "approve" });
  assert.equal(
    (
      await pg.query('SELECT 1 FROM "SandboxCharge" WHERE booking=$1', [
        b.booking,
      ])
    ).rowCount,
    0,
  );
  await market(p, "checkout", { amount: "200", outcome: "approve" });
  await travel("Market");
  await check(p, "Simulated approval");
  await market(p, "refund");
  await market(p, "convert");
  await market(p, "list", { amount: "500" });
  const stale = (
    await pg.query('SELECT offer FROM "MarketTicket" WHERE booking=$1', [
      b.booking,
    ])
  ).rows[0].offer;
  assert.equal((await market(other, "withdraw")).status(), 403);
  await market(p, "withdraw");
  await market(p, "list", { amount: "500" });
  assert.equal(
    (await market(other, "buy", { offer: stale, amount: "500" })).status(),
    403,
  );
  const offer = (
    await pg.query('SELECT offer FROM "MarketTicket" WHERE booking=$1', [
      b.booking,
    ])
  ).rows[0].offer;
  assert.ok(offer);
  assert.equal(
    (await market(other, "buy", { offer, amount: "1" })).status(),
    403,
  );
  await market(other, "buy", { offer, amount: "500" });
  assert.equal(
    (
      await pg.query(
        'SELECT owner FROM "Booking" WHERE room=$1 AND status=$2',
        [unitId, "Confirmed"],
      )
    ).rows[0].owner,
    ids[2],
  );
  assert.equal(
    (
      await pg.query('SELECT balance FROM "MarketWallet" WHERE owner=$1', [
        ids[0],
      ])
    ).rows[0].balance,
    10495,
  );
  await travel("Market");
  await check(p, "My ownership history");
  await check(p, "Credit 495 after 5 fee");
  const next = (
    await pg.query('SELECT bought FROM "MarketSale" WHERE sold=$1', [b.booking])
  ).rows[0].bought;
  await market(other, "list", { booking: next, amount: "300" });
  const resell = (
    await pg.query('SELECT offer FROM "MarketTicket" WHERE booking=$1', [next])
  ).rows[0].offer;
  assert.ok(resell);
  await market(p, "buy", { booking: next, amount: "300", offer: resell });
  const last = (
    await pg.query('SELECT bought FROM "MarketSale" WHERE sold=$1', [next])
  ).rows[0].bought;
  await pg.query(
    'UPDATE "Booking" SET arrival=CURRENT_DATE-3,departure=CURRENT_DATE-2 WHERE id=$1',
    [last],
  );
  assert.match(
    (await market(p, "list", { booking: last, amount: "100" })).headers()
      .location,
    /expired/,
  );
  console.log(
    "Wallet, liquidity, checkout, withdrawal, resale, fee, expiry and replay passed",
  );
}
