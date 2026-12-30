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
const endpoint = origin + "/api/intelligence";
async function ask(page, question, extra = {}) {
  const res = await page.request.post(endpoint, {
    headers: { origin },
    data: { question, ...extra },
  });
  assert.equal(res.status(), 200);
  return res.json();
}
const name = "AI check " + randomUUID();
try {
  const p = await fixture("USER", "Journey"),
    a = await fixture("ADMIN", "Ops");
  const guest = await browser.newPage();
  assert.equal((await guest.request.get(endpoint)).status(), 401);
  assert.equal(
    (
      await p.request.post(endpoint, {
        headers: { origin: "https://example.org" },
        data: { question: "Paris" },
      })
    ).status(),
    403,
  );
  await p.goto(origin + "/dashboard?section=Intelligence", {
    waitUntil: "networkidle",
  });
  await p.screenshot({ path: "preview-intelligence.png", fullPage: true });
  await p.getByRole("button", { name: "Explore Kyoto" }).click();
  await p.getByText("Review trip draft").waitFor();
  await p.getByText("Review trip draft").click();
  await p.locator("input[name=start]").fill("2030-05-01");
  await p.locator("input[name=finish]").fill("2030-05-03");
  await p.getByText(/Sources \(/).click();
  await p
    .getByText(/Yasaka/)
    .first()
    .waitFor();
  await p.getByText("Review trip draft").click();
  await p.setViewportSize({ width: 375, height: 812 });
  await p.getByLabel("Dark mode").click();
  await p.screenshot({ path: "preview-ai-mobile.png", fullPage: true });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.getByText("Review trip draft").click();
  await p.getByText("Save to my trips").click();
  await p
    .getByText(/2030-05-03/)
    .first()
    .waitFor();
  await p.goto(origin + "/dashboard?section=Intelligence", {
    waitUntil: "networkidle",
  });
  await p
    .getByLabel("Conversations")
    .selectOption({ label: "Plan a temple walk in Kyoto" });
  await p.getByText("Remembering Kyoto").waitFor();
  await p
    .getByLabel("Question", { exact: true })
    .fill("What about hotels there?");
  await p.getByLabel("Send question").click();
  await p
    .getByText(/Context: Kyoto/)
    .first()
    .waitFor();
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  const evaluate = (page) =>
    page.request.post(endpoint, {
      headers: { origin },
      data: { action: "evaluate" },
    });
  assert.equal((await evaluate(p)).status(), 403);
  const reports = await (await evaluate(a)).json();
  console.table(reports[0].results);
  assert.ok(reports[0].results.every((t) => t.pass));
  for (const [query, match] of [
    ["temple walks", "Kyoto"],
    ["Eiffel Tower", "Paris"],
    ["Lake Beratan", "Bali"],
    ["Lago di Braies", "Dolomites"],
    ["coastal villages", "Manarola"],
  ]) {
    const r = await ask(p, query);
    assert.ok(
      r.sources.some((s) => s.title.includes(match)),
      query,
    );
  }
  await pg.query(
    'INSERT INTO "Trip"(owner,destination,start,finish,notes) VALUES($1,$2,current_date,current_date+1,$3)',
    [ids[0], "Private trip", "hidden notes"],
  );
  assert.match((await ask(p, "My trips")).text, /Private trip/);
  assert.ok(
    !(await ask(a, "Operations summary")).text.includes("Private trip"),
  );
  assert.ok(
    !(await ask(p, "Operations summary")).tools.includes("Operations summary"),
  );
  const room = await pg.query(
    `WITH h AS (INSERT INTO "Hotel"(name,destination,address,description,published) VALUES($1,'Kyoto','Test','Test',true) RETURNING id) INSERT INTO "Room"(hotel,label,rate,capacity) SELECT id,'Test',3900,2 FROM h RETURNING id`,
    [name],
  );
  const date = (n) =>
    new Date(Date.now() + 86400000 * n).toISOString().slice(0, 10);
  const stay = {
    arrival: date(8),
    departure: date(10),
    guests: 2,
    budget: 7800,
  };
  const offers = async (opts) =>
    (await ask(p, "Find Kyoto rooms", opts)).offers.find(
      (o) => o.hotel === name,
    );
  assert.equal((await offers(stay)).total, 7800);
  const first = await ask(p, "Find Kyoto rooms", stay);
  const ref = { chat: first.chat, revision: first.revision };
  const url = endpoint + "?id=" + ref.chat;
  assert.equal((await a.request.get(url)).status(), 404);
  assert.equal(
    (await a.request.delete(url, { headers: { origin } })).status(),
    404,
  );
  assert.equal((await ask(p, "My trips", ref)).chat, undefined);
  const second = await ask(p, "Check again", ref);
  assert.ok(second.offers.some((o) => o.hotel === name));
  assert.equal(
    (
      await p.request.post(endpoint, {
        headers: { origin },
        data: { ...ref, question: "Again" },
      })
    ).status(),
    409,
  );
  assert.equal(await offers({ ...stay, budget: 7799 }), undefined);
  await pg.query(
    `INSERT INTO "Booking"(owner,room,arrival,departure,guests,rate) VALUES($1,$2,$3,$4,2,3900)`,
    [ids[0], room.rows[0].id, stay.arrival, stay.departure],
  );
  assert.equal(await offers(stay), undefined);
  const third = await ask(p, "Check again", {
    ...ref,
    revision: second.revision,
  });
  assert.ok(!third.offers.some((o) => o.hotel === name));
  assert.equal(
    (await ask(p, "Try Bali instead", { ...ref, revision: third.revision }))
      .location,
    "Bali",
  );
  assert.equal(
    (await p.request.delete(url, { headers: { origin } })).status(),
    204,
  );
  assert.equal((await p.request.get(url)).status(), 404);
  console.log(
    "Local search, 5/5 guide checks, access, totals and sold-out inventory passed",
  );
  if (process.argv.includes("--live")) {
    for (const provider of ["groq", "gemini"]) {
      const result = await ask(
        p,
        "Plan a temple walk in Kyoto and find a hotel. Cite a guide.",
        { provider },
      );
      console.log(provider, result.mode, result.tools);
      assert.equal(result.mode.toLowerCase(), provider);
      for (const agent of [
        "Destination specialist",
        "Stay specialist",
        "Itinerary editor",
      ])
        assert.ok(result.tools.includes(agent));
      if (provider === "groq") {
        const follow = await ask(
          p,
          "Which temple should I visit there? Cite a guide.",
          { provider, chat: result.chat, revision: result.revision },
        );
        assert.equal(follow.mode, "Groq");
        assert.equal(follow.location, "Kyoto");
        assert.ok(follow.tools.includes("Context: Kyoto"));
      }
      assert.ok(result.tools.includes("Hybrid retrieval"));
      assert.ok(result.tools.some((t) => t.startsWith("Agent: ")));
      assert.ok(result.sources.every((s) => s.title.includes("Kyoto")));
      assert.ok(/\[\d+\]/.test(result.text));
    }
  }
} finally {
  await browser.close();
  await pg.query('DELETE FROM "User" WHERE id=ANY($1::uuid[])', [ids]);
  await pg.query(
    'DELETE FROM "Room" WHERE hotel IN (SELECT id FROM "Hotel" WHERE name=$1)',
    [name],
  );
  await pg.query('DELETE FROM "Hotel" WHERE name=$1', [name]);
  await pg.end();
}
