import { account, db, origin } from "../../identity";
import { cities } from "../../cities";
async function events(req: Request) {
  const u = await account(req.method === "GET");
  if (!u) return null;
  const city = new URL(req.url).searchParams.get("city") ?? "";
  const admin = u.role === "ADMIN";
  const { rows } = await db.query(
    `WITH feed AS (
SELECT 'incident:'||id||':'||greatest(resolved,escalated,acknowledged,delivered,created)::text||':'||coalesce(operator::text,'')||':'||(acknowledged IS NOT NULL)::text AS event,kind||' · '||CASE WHEN resolved IS NOT NULL THEN 'Resolved' WHEN acknowledged IS NOT NULL THEN 'Acknowledged' WHEN delivered IS NOT NULL THEN 'Delivered to local desk' WHEN operator IS NOT NULL THEN 'Assigned' ELSE 'Queued' END||CASE WHEN escalated IS NOT NULL THEN ' · Escalated' ELSE '' END AS title,'Help' AS section,greatest(resolved,escalated,acknowledged,delivered,created) AS created FROM "Incident" WHERE owner=$1 OR $2 OR (operator=$1 AND $3='OPERATOR' AND resolved IS NULL)
UNION ALL SELECT 'advisory:'||id,city||' · '||headline,'Safety',reported FROM "Advisory" WHERE city=$4 AND withdrawn IS NULL AND reported>now()-interval '24 hours' AND reported<=now() AND critical
UNION ALL SELECT 'sale:'||s.id,CASE WHEN b.owner=$1 THEN 'Ticket purchased' ELSE 'Ticket sold' END||' · '||s.city,'Market',s.created FROM "MarketSale" s LEFT JOIN "Booking" b ON b.id=s.bought LEFT JOIN "Booking" a ON a.id=s.sold WHERE b.owner=$1 OR a.owner=$1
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
