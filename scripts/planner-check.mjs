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
    await a.goto(origin + "/admin/dashboard?section=Safety");
    await a.getByText("Publish a report", { exact: true }).click();
    const review = a
      .locator(".safety-brief details form")
      .filter({ has: a.locator("[name=headline]") });
    const feed = a.getByLabel("Review an RSS or Atom file");
    const xml = async (content) =>
      feed.setInputFiles({
        name: "news.xml",
        mimeType: "application/xml",
        buffer: Buffer.from(content),
      });
    await xml("<!DOCTYPE rss><rss/>");
    await check(a, "Cannot read this feed");
    const stamp = new Date(Date.now() - 60000);
    const usgs =
      "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.atom";
    await a.route(usgs, (route) => route.abort());
    await click(a, "Refresh USGS earthquakes");
    await check(a, "USGS unavailable");
    await a.unroute(usgs);
    const event = "https://earthquake.usgs.gov/earthquakes/eventpage/test";
    await a.route(usgs, (route) =>
      route.fulfill({
        contentType: "application/atom+xml",
        headers: { "Access-Control-Allow-Origin": "*" },
        body: `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>M 5.1 - Fixture</title><updated>${stamp.toISOString()}</updated><link rel="alternate" href="${event}"/></entry><entry><title>Wrong host</title><updated>${stamp.toISOString()}</updated><link href="https://example.test/other"/></entry></feed>`,
      }),
    );
    await click(a, "Refresh USGS earthquakes");
    await check(a, "Earthquake · M 5.1");
    assert.equal(await a.getByText("Wrong host", { exact: false }).count(), 0);
    await click(a, "Earthquake · M 5.1 - Fixture · earthquake.usgs.gov");
    assert.equal(await review.locator("[name=source]").inputValue(), event);
    assert.equal(await review.locator("[name=reviewed]").isChecked(), false);
    await a.unroute(usgs);
    await xml(
      `<rss><channel><item><title>Flash flood warning</title><link>https://example.test/story</link><pubDate>${stamp.toUTCString()}</pubDate></item><item><title>Expired story</title><link>https://example.test/expired</link><pubDate>Wed, 01 Jan 2020 04:00:00 GMT</pubDate></item></channel></rss>`,
    );
    await click(a, "Flash flood warning · example.test");
    assert.equal(
      await review.locator("[name=source]").inputValue(),
      "https://example.test/story",
    );
    assert.equal(
      await review.locator("[name=reported]").inputValue(),
      stamp.toISOString().slice(0, 16),
    );
    assert.equal(await review.locator("[name=reviewed]").isChecked(), false);
    await xml(
      `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Flash flood warning</title><link href="https://example.test/atom"/><published>${stamp.toISOString()}</published></entry></feed>`,
    );
    await click(a, "Flash flood warning · example.test");
    assert.equal(
      await review.locator("[name=source]").inputValue(),
      "https://example.test/atom",
    );
    await check(review, "Urgency cue");
    await click(review, "Apply review cues");
    assert.equal(
      await review.locator("[name=category]").inputValue(),
      "Weather",
    );
    assert.equal(await review.locator("[name=critical]").isChecked(), true);
    await review.locator("[name=reviewed]").check();
    await review.locator("[name=headline]").fill("Flash flood warning lifted");
    assert.equal(await review.locator("[name=critical]").isChecked(), false);
    assert.equal(await review.locator("[name=reviewed]").isChecked(), false);
    await check(review, "No automatic priority");
    await travel("Safety");
    await p.locator(".brief-tools select").first().selectOption("Paris");
    await click(p, "Confirm city");
    await check(p, "Critical · Planner test evidence");
    await p.locator(".sectors button").first().click();
    await check(p, "No matching reports");
    await check(p, "Critical · Planner test evidence");
    await click(p, "Clear sector · NW");
    await check(p, "Published in Voyara");
    const brief = async (question) => {
      const response = await p.request.post(origin + "/api/intelligence", {
        headers: { origin },
        data: { question, provider: "gemini" },
      });
      assert.equal(response.status(), 200);
      const data = await response.json();
      assert.equal(data.mode, "Local safety");
      assert.equal(data.chat, undefined);
      return data;
    };
    const advisory = await brief("Is Paris safe?");
    assert.equal(advisory.sources.length, 1);
    assert.equal(advisory.sources[0].url, "https://example.test/planner");
    assert.match(advisory.text, /Planner test evidence/);
    assert.equal((await brief("Crime alerts for Kyoto")).sources.length, 0);
    assert.equal((await brief("Safety in Paris and Pune")).sources.length, 0);
    assert.equal((await brief("SOS")).action.url, "?section=Help");
    await travel("Planner");
    const card = p
      .locator(".planner article")
      .filter({ hasText: "2033-04-01" });
    await check(card, "Planner test evidence");
    await check(card, "1 critical · 1 source domain · Centre");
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
    await p.getByLabel("Translate into").selectOption("4");
    await p
      .getByRole("combobox", { name: "Phrase", exact: true })
      .selectOption({ label: "I lost my passport." });
    await check(p, "माझा पासपोर्ट हरवला आहे.");
    await p.getByLabel("Speak or type in").selectOption("4");
    await p.getByLabel("Translate into").selectOption("0");
    await p.getByLabel("Transcript", { exact: true }).fill("मला मदत हवी आहे.");
    await p
      .locator('p[lang="en-US"]')
      .filter({ hasText: "I need help." })
      .waitFor();
    await p.getByLabel("Speak or type in").selectOption("0");
    await p.getByLabel("Translate into").selectOption("1");
    await p.evaluate(() =>
      Object.defineProperty(window, "Translator", {
        configurable: true,
        value: {
          availability: async () => "available",
          create: async () => ({
            translate: async (input) => "Local result " + input,
            destroy() {
              window.translationClosed = true;
            },
          }),
        },
      }),
    );
    const transcript = p.getByRole("textbox", { name: "Transcript" });
    await transcript.fill("Synthetic sample");
    await click(p, "Translate on device");
    await check(p, "Local result Synthetic sample");
    assert.ok(await p.evaluate(() => window.translationClosed));
    await p.evaluate(
      () => (window.Translator.availability = async () => "downloadable"),
    );
    await transcript.fill("Another sample");
    await click(p, "Translate on device");
    await check(p, "unavailable offline");
    await click(p, "Clear transcript");
    assert.equal(await p.getByText("Local result Synthetic sample").count(), 0);
    const consent = p.getByLabel("Allow one on-device microphone session");
    const start = p.getByRole("button", { name: "Start microphone" });
    await p.evaluate(() => {
      Object.defineProperty(window, "SpeechRecognition", {
        configurable: true,
        value: class {
          processLocally = false;
          start() {
            window.plannerMock = this;
          }
          abort() {
            window.plannerAborted = true;
          }
        },
      });
    });
    await consent.check();
    await start.click();
    await check(p, "Listening on device");
    assert.equal(
      await p.evaluate(() => window.plannerMock.processLocally),
      true,
    );
    await p.evaluate(() =>
      window.plannerMock.onresult({ results: [[{ transcript: "Thank you" }]] }),
    );
    await check(p, "धन्यवाद।");
    await click(p, "Stop microphone");
    assert.equal(await p.evaluate(() => window.plannerAborted), true);
    assert.equal(await start.isDisabled(), true);
    await click(p, "Clear transcript");
    await p.evaluate(() => {
      Object.defineProperty(window, "SpeechRecognition", {
        configurable: true,
        value: undefined,
      });
    });
    await consent.check();
    await start.click();
    await check(p, "Local dictation unavailable");
    assert.equal(await start.isDisabled(), true);
    const photo = p.getByLabel("Check a photo");
    assert.equal(await photo.isDisabled(), true);
    await p.getByLabel("Allow one local photo check").check();
    const pixels = await p.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = c.height = 32;
      const ctx = c.getContext("2d");
      ctx.fillRect(0, 0, 32, 32);
      return c.toDataURL().split(",")[1];
    });
    await photo.setInputFiles({
      name: "fixture.png",
      mimeType: "image/png",
      buffer: Buffer.from(pixels, "base64"),
    });
    await check(p, "Mostly dark.");
    await check(p, "Insufficient image detail.");
    assert.equal(await photo.isDisabled(), true);
    await click(p, "Clear photo check");
    assert.equal(
      await p.getByText("Mostly dark.", { exact: false }).count(),
      0,
    );
    const gradient = await p.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = c.height = 256;
      const ctx = c.getContext("2d");
      for (let x = 0; x < 256; x++) {
        ctx.fillStyle = "rgb(" + x + ",100,150)";
        ctx.fillRect(x, 0, 1, 256);
      }
      return c.toDataURL().split(",")[1];
    });
    const analyze = async () => {
      await p.getByLabel("Allow one local photo check").check();
      await photo.setInputFiles({
        name: "gradient.png",
        mimeType: "image/png",
        buffer: Buffer.from(gradient, "base64"),
      });
    };
    await analyze();
    await check(p, "Inconclusive visual match.");
    await click(p, "Clear photo check");
    const model = origin + "/classifier/disaster.onnx";
    await p.route(model, (route) => route.abort());
    await analyze();
    await check(p, "Photo classification unavailable.");
    await p.unroute(model);
    await click(p, "Clear photo check");
    console.log(
      "USGS review, local inference, low detail and offline fallback passed",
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
