import { account, db } from "../identity";
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  const admin = (await account())?.role === "ADMIN";
  const photo = (
    await db.query(
      'SELECT photo FROM "Hotel" WHERE id::text=$1 AND website IS NULL AND (published OR $2)',
      [id, admin],
    )
  ).rows[0]?.photo;
  return photo
    ? new Response(new Uint8Array(photo), {
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      })
    : new Response(null, { status: 404 });
}
