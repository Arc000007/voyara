import { createHash } from "node:crypto";
import { db } from "./identity";
import { issuer } from "./visit";

export const categories = [
  "Safety",
  "Service",
  "Infrastructure",
  "Environment",
  "Other",
];
export const priorities = ["Low", "Normal", "High", "Urgent"];
type Filing = {
  id: string;
  owner: string;
  category: string;
  priority: string;
  description: string;
  location: string;
  contact: string;
  evidence: string;
  receipt: string | null;
};
export function digest(c: Filing) {
  return (
    "0x" +
    createHash("sha256")
      .update(
        JSON.stringify([
          "voyara:complaint:v1",
          c.id,
          c.owner,
          c.category,
          c.priority,
          c.description,
          c.location,
          c.contact,
          c.evidence,
        ]),
      )
      .digest("hex")
  );
}
async function anchor(c: Filing) {
  const proof = await issuer("fileComplaint", { ref: digest(c) });
  if (!proof?.hash) return "Saved privately. Blockchain receipt pending.";
  await db.query(
    'UPDATE "Complaint" SET receipt=$2 WHERE id=$1 AND receipt IS NULL',
    [c.id, proof.hash],
  );
  return "Local blockchain receipt recorded.";
}
export async function complaint(
  actor: { id: string; role: string; duty: string | null },
  field: (key: string) => string,
) {
  const action = field("action"),
    id = field("id"),
    admin = actor.role === "ADMIN";
  if (action === "caseFile" && !admin) {
    const category = field("category"),
      priority = field("priority"),
      description = field("description"),
      location = field("location"),
      contact = field("contact"),
      evidence = field("evidence");
    if (
      !categories.includes(category) ||
      !priorities.includes(priority) ||
      !description ||
      description.length > 3000 ||
      !location ||
      location.length > 200 ||
      !contact ||
      contact.length > 150 ||
      evidence.length > 1000
    )
      return null;
    const { rows } = await db.query(
      'INSERT INTO "Complaint"(owner,category,priority,description,location,contact,evidence) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *',
      [actor.id, category, priority, description, location, contact, evidence],
    );
    return anchor(rows[0]);
  }
  if (!id) return null;
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const c = (
      await client.query('SELECT * FROM "Complaint" WHERE id=$1 FOR UPDATE', [
        id,
      ])
    ).rows[0];
    if (!c) return null;
    const owner = c.owner === actor.id;
    const officer =
      actor.duty === "OFFICER" &&
      c.officer === actor.id &&
      (
        await client.query(
          `SELECT 1 FROM "User" WHERE id=$1 AND duty='OFFICER' AND status='ACTIVE' FOR SHARE`,
          [actor.id],
        )
      ).rowCount;
    if (!owner && !admin && !officer) return null;
    if (action === "caseVerify" && c.receipt) {
      const proof = await issuer("verifyComplaint", {
        ref: digest(c),
        hash: c.receipt,
      });
      return proof?.hash === c.receipt
        ? "Original filing verified on local chain."
        : "Receipt unavailable or filing mismatch.";
    }
    if (action === "caseRetry" && owner && !c.receipt) {
      const proof = await issuer("fileComplaint", { ref: digest(c) });
      if (!proof?.hash) return "Blockchain receipt pending.";
      await client.query('UPDATE "Complaint" SET receipt=$2 WHERE id=$1', [
        id,
        proof.hash,
      ]);
      await client.query("COMMIT");
      return "Local blockchain receipt recorded.";
    }
    if (["Closed", "Rejected"].includes(c.state)) return null;
    let state = c.state,
      assigned = c.officer;
    const note = field("note");
    if (note.length > 1000) return null;
    if (action === "caseAssign" && admin) {
      const target = field("officer");
      if (
        !target ||
        target === assigned ||
        !(
          await client.query(
            `SELECT 1 FROM "User" WHERE id::text=$1 AND id<>$2 AND duty='OFFICER' AND status='ACTIVE' FOR SHARE`,
            [target, c.owner],
          )
        ).rowCount
      )
        return null;
      assigned = target;
      if (state === "Submitted") state = "Assigned";
    } else if (action === "caseComment" && note && (owner || officer)) {
      // A comment preserves the current state.
    } else if (action === "caseAccept" && officer && state === "Assigned")
      state = "Accepted";
    else if (
      action === "caseEscalate" &&
      (owner || officer) &&
      state === "Accepted"
    )
      state = "Escalated";
    else if (action === "caseReject" && officer && state === "Assigned" && note)
      state = "Rejected";
    else if (
      action === "caseClose" &&
      officer &&
      ["Accepted", "Escalated"].includes(state) &&
      note
    )
      state = "Closed";
    else return null;
    const entry = {
      at: new Date().toISOString(),
      role: admin ? "Admin" : owner ? "Traveller" : "Officer",
      event: action.slice(4),
      note,
    };
    await client.query(
      'UPDATE "Complaint" SET state=$2,officer=$3,history=history||$4::jsonb WHERE id=$1',
      [id, state, assigned, JSON.stringify([entry])],
    );
    await client.query("COMMIT");
    return "Complaint updated.";
  } finally {
    try {
      await client.query("ROLLBACK");
    } finally {
      client.release();
    }
  }
}
