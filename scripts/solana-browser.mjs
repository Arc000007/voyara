import { chromium } from "playwright";
import { Pool } from "pg";
import { randomUUID, createHash } from "node:crypto";
import assert from "node:assert/strict";
const origin = process.env.PREVIEW_ORIGIN || "http://127.0.0.1:3000";
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
assert.match(
  process.env.DATABASE_URL ?? "",
  /^postgresql:\/\/postgres@127\.0\.0\.1:\d+\/postgres$/,
);
assert.equal(process.env.TEST_PASSPORT, "1");
const pg = new Pool({ connectionString: process.env.DATABASE_URL });
const browser = await chromium.launch({ channel: "chrome", headless: true });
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
    `INSERT INTO "Session"(digest,"userId","idToken",expires) VALUES($1,$2,'fixture',now()+interval '30 minutes')`,
    [digest, id],
  );
  const page = await browser.newPage({
    viewport: { width: 1366, height: 900 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(16000);
  await page
    .context()
    .addCookies([{ url: origin, name: "voyara", value: token }]);
  return page;
}
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
const check = (p, s) => p.getByText(s, { exact: false }).first().waitFor();
const go = (p, s) =>
  p.goto(origin + (p === a ? "/admin" : "") + "/dashboard?section=" + s, {
    waitUntil: "networkidle",
  });
import { generateKeyPairSync, sign } from "node:crypto";
import bs58 from "bs58";
const p = await fixture("USER", "Local traveller"),
  a = await fixture("ADMIN", "Local admin"),
  v = await fixture("USER", "Local verifier");
try {
  await pg.query(`UPDATE "User" SET duty='VERIFIER' WHERE id=$1`, [ids[2]]);
  await pg.query(
    `INSERT INTO "Trip"(owner,destination,start,finish,notes) VALUES($1,'Kyoto',current_date,current_date+5,'Local trip')`,
    [ids[0]],
  );
  const keys = generateKeyPairSync("ed25519");
  const addr = bs58.encode(
    keys.publicKey.export({ type: "spki", format: "der" }).subarray(-32),
  );
  await p.exposeFunction("testSign", (bytes) =>
    Array.from(sign(null, Buffer.from(bytes), keys.privateKey)),
  );
  await p.addInitScript((address) => {
    window.phantom = {
      solana: {
        connect: async () => ({ publicKey: address }),
        signMessage: async (bytes) =>
          new Uint8Array(await window.testSign(Array.from(bytes))),
      },
    };
  }, addr);
  await go(p, "Account");
  await click(p, "Phantom");
  await check(p, "Wallet linked.");
  if (process.env.TEST_DEVNET_READ === "1") {
    await click(p, "Devnet balance");
    await check(p, "0 Devnet SOL");
    console.log("Live Devnet genesis and fresh test wallet balance passed");
  }
  async function panel(page, section) {
    await go(page, section);
    const box = page.locator(".solana-panel").first();
    await box.locator("summary").first().click();
    return box;
  }
  const pass = await panel(p, "Passport");
  await click(pass, "Issue Solana passport");
  await check(pass, addr);
  await click(pass, "Create 90-second code");
  const code = await pass.getByLabel("Single-use Solana code").inputValue();
  const verifier = await panel(v, "Verify");
  async function verify(expected) {
    await verifier.getByLabel("Solana visit code").fill(code);
    await click(verifier, "Verify Solana visit");
    await check(verifier, expected);
  }
  await verify("Solana visit confirmed");
  await verify("Not verified");
  await pass.getByText("Revoke Solana visit", { exact: true }).click();
  await click(pass, "Confirm Solana revocation");
  await check(pass, "Revoked");
  console.log(
    "Linked wallet, NFT, verification, replay rejection and revocation passed",
  );
  await go(p, "Help");
  await click(p, "Queue local report");
  await check(p, "Panic · Queued");
  async function sync(page, section, status) {
    const box = await panel(page, section);
    await click(box, "Sync Solana proof");
    await check(box, status);
    await check(box, "Latest signature");
  }
  await sync(p, "Help", "Recorded");
  await go(p, "Complaints");
  for (const name of ["contact", "location", "description", "evidence"])
    await p
      .locator("[name=" + name + "]:visible")
      .first()
      .fill("Synthetic " + name);
  await click(p, "Submit local complaint");
  await check(p, "Local blockchain receipt");
  await sync(p, "Complaints", "Filed");
  const op = await fixture("USER", "Operator"),
    officer = await fixture("USER", "Officer");
  await pg.query(`UPDATE "User" SET duty='OPERATOR' WHERE id=$1`, [ids[3]]);
  await pg.query(`UPDATE "User" SET duty='OFFICER' WHERE id=$1`, [ids[4]]);
  await go(a, "Help");
  await a.locator("select[name=operator]").selectOption(ids[3]);
  await click(a, "Assign operator");
  await check(a, "Panic · Assigned");
  await go(op, "Help");
  await click(op, "Acknowledge");
  await check(op, "Operator acknowledged");
  await sync(op, "Help", "Acknowledged");
  await click(op, "Resolve");
  await check(op, "Report updated");
  await go(a, "Complaints");
  await a.locator("select[name=officer]").selectOption(ids[4]);
  await click(a, "Assign officer");
  await check(a, "Case · Assigned");
  await go(officer, "Complaints");
  await click(officer, "Accept");
  await check(officer, "Case · Accepted");
  await sync(officer, "Complaints", "Accepted");
  await go(p, "Complaints");
  await click(p, "Escalate");
  await check(p, "My complaint · Escalated");
  await sync(p, "Complaints", "Escalated");
  await go(officer, "Complaints");
  await officer.locator("[name=note]").first().fill("Synthetic resolution");
  await click(officer, "Close with reason");
  await check(officer, "Case · Closed");
  await sync(a, "Help", "Resolved");
  await sync(a, "Complaints", "Closed");
  console.log(
    "Local alert and e-FIR proof creation and staff synchronization passed",
  );
} finally {
  await browser.close();
  await pg.query('DELETE FROM "User" WHERE id=ANY($1::uuid[])', [ids]);
  await pg.end();
}
