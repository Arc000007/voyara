import assert from "node:assert/strict";
export async function checkPlanner({
  p,
  a,
  other,
  pg,
  ids,
  origin,
  travel,
  check,
  click,
}) {
  const {
    rows: [t],
  } = await pg.query(
    `INSERT INTO "Trip"(owner,destination,start,finish,notes) VALUES($1,'Paris','2033-04-01','2033-04-03','') RETURNING id,start::text,finish::text,destination`,
    [ids[0]],
  );
  try {
    await pg.query(
      `INSERT INTO "Advisory"(author,city,sector,category,headline,source,critical,reported) VALUES($1,'Paris','Centre','Transport','Planner test evidence','https://example.test/planner',true,now()),($1,'Paris','NW','Crime','Expired evidence','https://example.test/expired',true,now()-interval '25 hours'),($1,'Pune','NW','Health','Other city evidence','https://example.test/other',true,now())`,
      [ids[1]],
    );
    await travel("Planner");
    const card = p
      .locator(".planner article")
      .filter({ hasText: "2033-04-01" });
    await check(card, "Planner test evidence");
    assert.equal(
      await card.getByText(/Expired evidence|Other city evidence/).count(),
      0,
    );
    await click(card, "Add activity");
    await card.getByLabel("Activity", { exact: true }).fill("Museum visit");
    await card.getByLabel("Cost ₹").fill("250");
    await click(card, "Save itinerary");
    await check(card, "Itinerary saved.");
    await p.reload();
    assert.equal(
      await card.getByLabel("Activity", { exact: true }).inputValue(),
      "Museum visit",
    );
    const post = async (page, items = [], revision = 0) =>
      (
        await page.request.post(origin + "/api/planner", {
          headers: { origin },
          data: { ...t, items, revision },
        })
      ).status();
    assert.equal(await post(a), 403);
    assert.equal(await post(other, [], 1), 409);
    assert.equal(await post(p), 409);
    assert.equal(
      await post(
        p,
        [{ activity: "Late", day: "2033-04-04", time: "11:30", cost: 1 }],
        1,
      ),
      409,
    );
    assert.equal(
      await post(
        p,
        [{ activity: "Bad", day: t.start, time: "25:00", cost: 1 }],
        1,
      ),
      400,
    );
    assert.equal(
      await p.getByRole("button", { name: "Start microphone" }).isDisabled(),
      true,
    );
    await p.getByLabel("Transcript", { exact: true }).fill("Thank you.");
    await check(p, "धन्यवाद।");
    await click(p, "Clear transcript");
    assert.equal(
      await p.getByLabel("Transcript", { exact: true }).inputValue(),
      "",
    );
    console.log(
      "Itinerary persistence, conflicts, advisory isolation, translation and voice consent passed",
    );
  } finally {
    await pg.query('DELETE FROM "Trip" WHERE id=$1', [t.id]);
    await pg.query(
      `DELETE FROM "Advisory" WHERE author=$1 AND source IN ('https://example.test/planner','https://example.test/expired','https://example.test/other')`,
      [ids[1]],
    );
  }
}
