import { NextResponse } from "next/server";
import { db, key, origin, config } from "../../identity";
import { buildEndSessionUrl } from "openid-client";
export async function POST(request: Request) {
  if (request.headers.get("origin") !== origin)
    return new Response(null, { status: 403 });
  const { rows } = await db.query(
    'DELETE FROM "Session" s USING "User" u WHERE s."userId"=u.id AND digest=$1 RETURNING s."idToken",u.role',
    [await key()],
  );
  let url = new URL(origin);
  if (rows.length)
    try {
      url = buildEndSessionUrl(await config(rows[0].role === "ADMIN"), {
        id_token_hint: rows[0].idToken,
        post_logout_redirect_uri: origin + "/",
      });
    } catch {
      /* Local session already revoked. The next sign-in always prompts. */
    }
  const response = NextResponse.redirect(url, 303);
  response.cookies.delete("voyara");
  response.cookies.delete("voyara-flow");
  return response;
}
