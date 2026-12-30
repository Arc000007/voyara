import sharp from "sharp";
import { NextResponse } from "next/server";
import { account, db, origin } from "../../identity";
const deny = () => new Response(null, { status: 404 });
const scopes = {
  dispute: {
    tab: "Disputes",
    query: `SELECT d.id FROM "Dispute" d JOIN "Booking" b ON b.id=d.booking JOIN "Vendor" v ON v.id=d.vendor WHERE d.id::text=$1 AND (b.owner=$2 OR (v.owner=$2 AND $3='VENDOR')) AND d.resolved IS NULL`,
  },
  incident: {
    tab: "Help",
    query: `SELECT id FROM "Incident" WHERE id::text=$1 AND owner=$2 AND resolved IS NULL AND $3::text IS NOT NULL`,
  },
  complaint: {
    tab: "Complaints",
    query: `SELECT id FROM "Complaint" WHERE id::text=$1 AND owner=$2 AND state NOT IN ('Rejected','Closed') AND $3::text IS NOT NULL`,
  },
};
export async function GET(req: Request) {
  const user = await account();
  if (!user) return deny();
  const id = new URL(req.url).searchParams.get("id");
  const { rows } = await db.query(
    `SELECT e.image FROM "Evidence" e LEFT JOIN "Incident" i ON e.incident=i.id LEFT JOIN "Complaint" c ON e.complaint=c.id LEFT JOIN "Dispute" d ON e.dispute=d.id LEFT JOIN "Vendor" v ON v.id=d.vendor LEFT JOIN "Booking" b ON b.id=d.booking
WHERE e.id::text=$1 AND e.created>now()-interval '30 days' AND ($2 OR $3 IN (b.owner,i.owner,c.owner) OR ($4='VENDOR' AND v.owner=$3) OR ($4='OFFICER' AND c.officer=$3) OR ($4='OPERATOR' AND i.operator=$3 AND i.resolved IS NULL))`,
    [id, user.role === "ADMIN", user.id, user.duty],
  );
  return rows.length
    ? new Response(new Uint8Array(rows[0].image), {
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": "private, no-store",
          "Content-Disposition": "attachment; filename=evidence.jpg",
          "X-Content-Type-Options": "nosniff",
        },
      })
    : deny();
}
export async function POST(req: Request) {
  if (req.headers.get("origin") !== origin) return deny();
  const user = await account();
  if (user?.role !== "USER") return deny();
  const data = await req.formData(),
    kind = String(data.get("kind")) as keyof typeof scopes,
    file = data.get("image");
  if (!Object.hasOwn(scopes, kind)) return deny();
  const scope = scopes[kind];
  const back = (message: string) =>
    NextResponse.redirect(
      origin +
        "/dashboard?" +
        new URLSearchParams({ section: scope.tab, message }),
      303,
    );
  if (!(file instanceof File) || !file.size || file.size > 3145728)
    return back("Choose a JPEG or PNG up to 3 MB.");
  let image: Buffer;
  try {
    const src = sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: 16000000,
    });
    if (!["jpeg", "png"].includes((await src.metadata()).format))
      return back("Unsupported image.");
    image = await src
      .rotate()
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .jpeg()
      .toBuffer();
  } catch {
    return back("Invalid image.");
  }
  await db.query(
    `DELETE FROM "Evidence" WHERE created<=now()-interval '30 days'`,
  );
  const result = await db.query(
    `INSERT INTO "Evidence"(${kind},owner,image) SELECT src.id,$2,$4 FROM (${scope.query} FOR UPDATE) src ON CONFLICT DO NOTHING`,
    [data.get("id"), user.id, user.duty ?? "", image],
  );
  return result.rowCount ? back("Evidence attached.") : deny();
}
