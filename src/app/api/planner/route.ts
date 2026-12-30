import { account, db, origin } from "../../identity";
export async function POST(req: Request) {
  if (req.headers.get("origin") !== origin)
    return new Response(null, { status: 403 });
  const u = await account();
  if (u?.role !== "USER") return new Response(null, { status: 403 });
  const body = await req.json().catch(() => null);
  const invalid = () => new Response(null, { status: 400 });
  if (
    !body ||
    typeof body.id !== "string" ||
    body.id.length !== 36 ||
    !Number.isInteger(body.revision) ||
    !Array.isArray(body.items) ||
    body.items.length > 80
  )
    return invalid();
  const items = [];
  for (const item of body.items) {
    if (
      !item ||
      typeof item.activity !== "string" ||
      !item.activity.trim() ||
      item.activity.length > 160 ||
      typeof item.day !== "string" ||
      !/^\d{4}-\d\d-\d\d$/.test(item.day) ||
      !Number.isFinite(Date.parse(item.day)) ||
      new Date(item.day).toISOString().slice(0, 10) !== item.day ||
      typeof item.time !== "string" ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time) ||
      !Number.isInteger(item.cost) ||
      item.cost < 0 ||
      item.cost > 1000000
    )
      return invalid();
    items.push({
      activity: item.activity.trim(),
      day: item.day,
      time: item.time,
      cost: item.cost,
    });
  }
  const saved = await db.query(
    `UPDATE "Trip" SET itinerary=$1,revision=revision+1 WHERE id::text=$2 AND owner=$3 AND revision=$4 AND start::text=$5 AND finish::text=$6 AND destination=$7 AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements($1::jsonb) AS e WHERE e->>'day'<start::text OR e->>'day'>finish::text) RETURNING revision`,
    [
      JSON.stringify(items),
      body.id,
      u.id,
      body.revision,
      body.start,
      body.finish,
      body.destination,
    ],
  );
  if (!saved.rowCount) return new Response(null, { status: 409 });
  return Response.json(saved.rows[0]);
}
