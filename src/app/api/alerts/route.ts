import { account, db, origin } from "../../identity";
import { cities } from "../../cities";
async function events(req: Request) {
  const u = await account();
  if (!u) return null;
  const city = new URL(req.url).searchParams.get("city") ?? "";
  const admin = u.role === "ADMIN";
  const { rows } = await db.query(
    `WITH feed AS (
SELECT 'incident:'||id||':'||coalesce(resolved,escalated,acknowledged,created)::text||':'||coalesce(operator::text,'')||':'||(acknowledged IS NOT NULL)::text AS event,kind||' · '||CASE WHEN resolved IS NOT NULL THEN 'Resolved' WHEN acknowledged IS NOT NULL THEN 'Acknowledged' WHEN operator IS NOT NULL THEN 'Assigned' ELSE 'Queued' END||CASE WHEN escalated IS NOT NULL THEN ' · Escalated' ELSE '' END AS title,'Help' AS section,created FROM "Incident" WHERE owner=$1 OR $2 OR (operator=$1 AND $3='OPERATOR' AND resolved IS NULL)
UNION ALL SELECT 'advisory:'||id,city||' · '||headline,'Safety',reported FROM "Advisory" WHERE city=$4 AND withdrawn IS NULL AND reported>now()-interval '24 hours' AND critical
UNION ALL SELECT 'ticket:'||id||':'||(reply IS NOT NULL)::text,CASE WHEN reply IS NULL THEN 'Support request received' ELSE 'Support reply available' END,'Support',created FROM "Ticket" WHERE owner=$1 OR $2
) SELECT f.*,r.owner IS NOT NULL AS seen FROM feed f LEFT JOIN "AlertRead" r ON r.owner=$1 AND r.event=f.event WHERE f.created>now()-interval '7 days' ORDER BY f.created DESC LIMIT 100`,
    [u.id, admin, u.duty, Object.hasOwn(cities, city) ? city : ""],
  );
  return { rows, owner: u.id };
}
export async function GET(req: Request) {
  const feed = await events(req);
  return feed
    ? Response.json(feed.rows, { headers: { "Cache-Control": "no-store" } })
    : new Response(null, { status: 403 });
}
export async function POST(req: Request) {
  if (req.headers.get("origin") !== origin)
    return new Response(null, { status: 403 });
  const feed = await events(req),
    key = (await req.json().catch(() => null))?.event;
  if (!feed?.rows.some((r) => r.event === key))
    return new Response(null, { status: 403 });
  await db.query(
    'INSERT INTO "AlertRead"(owner,event) VALUES($1,$2) ON CONFLICT DO NOTHING',
    [feed.owner, key],
  );
  return new Response(null, { status: 204 });
}
