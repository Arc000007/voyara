"use server";
import { createHash } from "node:crypto";
import { account, db } from "./identity";
import { digest } from "./complaint";
import { localRequest } from "./visit";

export type Receipt = {
  status: string;
  record?: string;
  signature?: string;
  mint?: string;
  holder?: string;
  linked?: boolean;
  code?: string;
  behind?: boolean;
};
const hash = (...values: unknown[]) =>
  createHash("sha256").update(JSON.stringify(values)).digest("hex");
const denied = { status: "Not verified" };
export async function solana(
  kind: string,
  id: string,
  action: string,
): Promise<Receipt> {
  const user = await account();
  if (
    !user ||
    typeof id !== "string" ||
    !["sync", "read", "revoke", "present", "verify", "check"].includes(action)
  )
    return denied;
  let code;
  if (action === "check") {
    if (
      user.duty !== "VERIFIER" ||
      kind !== "Passport" ||
      !/^SOL1\.[a-f0-9-]{36}\.[a-f0-9]{32}$/.test(id)
    )
      return denied;
    [, id, code] = id.split(".");
  }
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) return denied;
  const key = hash("voyara:solana:1", kind, id);
  let fields;
  if (kind === "Passport") {
    const row = (
      await db.query(
        `SELECT t.owner,t.destination,extract(epoch from t.start)::int AS start,extract(epoch from (t.finish+1))::int AS expires,w.address FROM "Trip" t LEFT JOIN "Wallet" w ON w.owner=t.owner AND w.network='Solana' WHERE t.id=$1`,
        [id],
      )
    ).rows[0];
    if (!row || (!code && user.id !== row.owner)) return denied;
    fields = {
      start: row.start,
      expires: row.expires,
      wallet: row.address,
      commitment: hash(key, row.owner, row.destination, row.start, row.expires),
    };
  } else {
    if (!["read", "sync"].includes(action)) return denied;
    const admin = user.role === "ADMIN";
    if (kind === "Help") {
      const r = (await db.query('SELECT * FROM "Incident" WHERE id=$1', [id]))
        .rows[0];
      if (
        !r ||
        !(
          admin ||
          r.owner === user.id ||
          (user.duty === "OPERATOR" && r.operator === user.id && !r.resolved)
        )
      )
        return denied;
      fields = {
        commitment: hash(key, r.owner, r.created, r.kind),
        stage: r.resolved ? 3 : r.acknowledged ? 2 : 1,
        alert: ["Panic", "Zone", "Anomaly"].indexOf(r.kind) + 1,
      };
    } else if (kind === "Complaints") {
      const c = (await db.query('SELECT * FROM "Complaint" WHERE id=$1', [id]))
        .rows[0];
      if (
        !c ||
        !(
          admin ||
          c.owner === user.id ||
          (user.duty === "OFFICER" && c.officer === user.id)
        )
      )
        return denied;
      if (c.state === "Rejected")
        return { status: "Rejected locally · no matching chain transition" };
      fields = {
        commitment: digest(c),
        stage:
          c.state === "Closed"
            ? 4
            : c.state === "Escalated"
              ? 3
              : c.state === "Accepted"
                ? 2
                : 1,
      };
    } else return denied;
  }
  const result = await localRequest<Receipt>(
    { kind, key, action, code, ...fields },
    5000,
    "solana",
  );
  if (!result)
    return { status: "Solana unavailable · local records are unchanged" };
  if (code)
    return result.status === "Solana visit confirmed"
      ? { status: result.status }
      : denied;
  if (result.code) result.code = "SOL1." + id + "." + result.code;
  return result;
}
