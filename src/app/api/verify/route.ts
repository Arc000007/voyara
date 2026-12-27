import { randomBytes, createHash } from "node:crypto";
import { account, db, origin } from "../../identity";
import { issuer } from "../../visit";

const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const deny = () => new Response(null, { status: 403 });

export async function POST(req: Request) {
  if (req.headers.get("origin") !== origin) return deny();
  const user = await account();
  if (user?.role !== "USER") return deny();
  const data = await req.json().catch(() => null);
  const purpose = data?.purpose ?? "visit";
  if (!["visit", "checkpoint", "grant", "withdrawPass"].includes(purpose))
    return deny();
  const duty = ["grant", "withdrawPass"].includes(purpose)
    ? "ISSUER"
    : "VERIFIER";
  if (data?.action === "present" && typeof data.ref === "string") {
    const visit = (
      await db.query('SELECT * FROM "Passport" WHERE owner=$1 AND ref=$2', [
        user.id,
        data.ref,
      ])
    ).rows[0];
    if (!visit || (await issuer("inspect", visit))?.status !== "active")
      return deny();
    const code = randomBytes(16).toString("hex");
    const result = await db.query(
      `UPDATE "Passport" p SET proof=$1,deadline=now()+interval '60 seconds'
 FROM "Wallet" w WHERE p.ref=$2 AND p.owner=$3 AND w.owner=p.owner AND w.network='EVM' AND w.address=p.holder`,
      [digest(purpose + ":" + code), visit.ref, user.id],
    );
    if (!result.rowCount) return deny();
    return Response.json(
      { code },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  if (user.duty !== duty || data?.action !== "check") return deny();
  const input = typeof data.code === "string" ? data.code.trim() : "";
  const code = /^(?:voyara:check:v1:)?([a-f0-9]{32})$/.exec(input)?.[1];
  const visit = code
    ? (
        await db.query(
          `UPDATE "Passport" p SET proof=NULL,deadline=NULL
 FROM "User" u,"Wallet" w WHERE p.proof=$1 AND p.deadline>now() AND p.owner<>$2
 AND u.id=p.owner AND u.status='ACTIVE' AND w.owner=p.owner AND w.network='EVM' AND w.address=p.holder
 RETURNING p.*`,
          [digest(purpose + ":" + code), user.id],
        )
      ).rows[0]
    : null;
  const proof = visit
    ? await issuer(purpose === "visit" ? "inspect" : purpose, visit)
    : null;
  const valid =
    purpose === "visit"
      ? proof?.status === "active"
      : purpose === "withdrawPass"
        ? proof?.revoked === true
        : (proof?.remaining ?? 0) > 0;
  const audit = await db.query(
    `INSERT INTO "Event"(owner,actor,action)
 SELECT id,'Access desk',$2 FROM "User" WHERE id=$1 AND status='ACTIVE' AND duty=$3`,
    [user.id, purpose + " " + (valid ? "accepted" : "rejected"), duty],
  );
  if (!audit.rowCount) return deny();
  return Response.json({ valid });
}
