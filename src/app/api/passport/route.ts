import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { account, db, origin } from "../../identity";
import { issuer } from "../../visit";
export async function POST(req: Request) {
  const denied = () => new Response(null, { status: 403 });
  if (req.headers.get("origin") !== origin) return denied();
  const user = await account();
  if (user?.role !== "USER") return denied();
  const form = await req.formData();
  const action = form.get("action");
  const back = (message: string) =>
    NextResponse.redirect(
      origin +
        "/dashboard?section=Passport&message=" +
        encodeURIComponent(message),
      303,
    );
  const client = await db.connect();
  let committed = false;
  try {
    await client.query("BEGIN");
    const query = client.query.bind(client);
    if (
      !(
        await query(
          `SELECT id FROM "User" WHERE id=$1 AND status='ACTIVE' FOR UPDATE`,
          [user.id],
        )
      ).rowCount
    )
      return denied();
    const deployment = await issuer("deployment");
    if (!deployment?.address)
      return back("Local issuer offline. No changes confirmed.");
    if (action === "revoke") {
      const visit = (
        await query('SELECT * FROM "Passport" WHERE owner=$1 AND ref=$2', [
          user.id,
          form.get("ref"),
        ])
      ).rows[0];
      if (!visit) return denied();
      return back(
        (await issuer("revoke", visit))?.status === "revoked"
          ? "Passport revoked."
          : "Revocation unconfirmed. Refresh to check.",
      );
    }
    if (action !== "issue") return denied();
    const item = (
      await query(
        `SELECT t.id AS trip,t.destination,c.id AS contact,w.address AS holder,
 extract(epoch from t.start)::float8 AS start,extract(epoch from (t.finish+1))::float8 AS "end"
 FROM "Trip" t JOIN "Contact" c ON c.owner=t.owner JOIN "Wallet" w ON w.owner=t.owner AND w.network='EVM'
 WHERE t.owner=$1 AND t.id=$2 AND c.id=$3 AND t.finish>=CURRENT_DATE FOR SHARE`,
        [user.id, form.get("trip"), form.get("contact")],
      )
    ).rows[0];
    if (!item) return denied();
    const last = (
      await query(
        `SELECT * FROM "Passport" WHERE owner=$1 AND trip=$2 AND contract=$3 ORDER BY created DESC LIMIT 1`,
        [user.id, item.trip, deployment.address],
      )
    ).rows[0];
    let previous;
    if (last) {
      const proof = await issuer("inspect", last);
      if (!proof) return back("Previous receipt unavailable. Try again.");
      if (proof.status !== "revoked") {
        if (
          last.holder !== item.holder ||
          last.start !== item.start ||
          last.destination !== item.destination ||
          last.end >= item.end
        )
          return back(
            "Extend the trip end date to renew, or revoke the existing passport before replacing it.",
          );
        previous = last;
      }
    }
    const visit = {
      ...item,
      ref: "0x" + randomBytes(32).toString("hex"),
      contract: deployment.address,
    };
    const proof = await issuer("issue", visit, previous);
    if (!proof?.hash)
      return back("No confirmed receipt. Check the local issuer.");
    await query(
      `INSERT INTO "Passport"(ref,owner,trip,contact,destination,holder,start,"end",contract,hash) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        visit.ref,
        user.id,
        item.trip,
        item.contact,
        item.destination,
        item.holder,
        item.start,
        item.end,
        visit.contract,
        proof.hash,
      ],
    );
    await query("COMMIT");
    committed = true;
    return back(previous ? "Passport renewed." : "Passport issued.");
  } catch {
    return back(
      "Could not confirm the passport. Refresh and check your visit.",
    );
  } finally {
    try {
      if (!committed) await client.query("ROLLBACK");
    } finally {
      client.release();
    }
  }
}
