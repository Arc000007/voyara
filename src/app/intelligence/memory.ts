import { db } from "../identity";
import type { Chat, Turn } from "./types";
import { places } from "../places";

export async function conversations(owner: string) {
  await db.query(
    `DELETE FROM "Conversation" WHERE updated < now()-interval '30 days'`,
  );
  return (
    await db.query(
      `SELECT id,revision,turns->0->>'question' AS title FROM "Conversation" WHERE owner=$1 ORDER BY updated DESC`,
      [owner],
    )
  ).rows;
}
export async function load(
  owner: string,
  id: string,
): Promise<Chat | undefined> {
  return (
    await db.query(
      `SELECT id,revision,turns FROM "Conversation" WHERE owner=$1 AND id=$2 AND updated>=now()-interval '30 days'`,
      [owner, id],
    )
  ).rows[0];
}
export async function append(
  owner: string,
  chat: Chat | undefined,
  turn: Turn,
): Promise<Chat | undefined> {
  const turns = JSON.stringify([...(chat?.turns || []).slice(-11), turn]);
  const result = chat
    ? await db.query(
        `UPDATE "Conversation" SET turns=$1,revision=revision+1,updated=now() WHERE id=$2 AND owner=$3 AND revision=$4 RETURNING id,revision,turns`,
        [turns, chat.id, owner, chat.revision],
      )
    : await db.query(
        'INSERT INTO "Conversation"(owner,turns) VALUES($1,$2) RETURNING id,revision,turns',
        [owner, turns],
      );
  return result.rows[0];
}
export function resolveLocation(
  question: string,
  selected: string,
  previous?: Pick<Turn, "location">,
) {
  const mentioned = places.filter((p) =>
    question.toLowerCase().includes(p[0].toLowerCase()),
  );
  if (mentioned.length) return mentioned.length === 1 ? mentioned[0][0] : "";
  if (selected) return selected;
  if (
    /\b(anywhere|all destinations|start over|somewhere else)\b/i.test(question)
  )
    return "";
  return previous?.location || "";
}
