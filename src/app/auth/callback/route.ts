import * as oidc from "openid-client";
import { NextRequest, NextResponse } from "next/server";
import {
  config,
  callback,
  origin,
  db,
  key,
  digest,
  localCookie,
} from "../../identity";
export async function GET(request: NextRequest) {
  let admin = false;
  try {
    const flow = JSON.parse(
      request.cookies.get("voyara-flow")?.value || "null",
    );
    if (!flow?.state || !flow.nonce || !flow.verifier)
      throw Error("Expired flow");
    admin = flow.admin === true;
    const provider = await config(admin);
    const tokens = await oidc.authorizationCodeGrant(
      provider,
      new URL(callback + request.nextUrl.search),
      {
        pkceCodeVerifier: flow.verifier,
        expectedState: flow.state,
        expectedNonce: flow.nonce,
        idTokenExpected: true,
      },
    );
    const claims = tokens.claims();
    if (
      !claims?.sub ||
      !tokens.id_token ||
      claims.email_verified !== true ||
      typeof claims.email !== "string"
    )
      throw Error("Unverified identity");
    const role = admin ? "ADMIN" : "USER";
    const session = oidc.randomState();
    const duration = admin ? 28800 : 86400;
    const result = await db.query(
      `WITH member AS (
 INSERT INTO "User" (id,"identitySubject",email,role,status,"updatedAt") VALUES(gen_random_uuid(),$1,$2,$3,'ACTIVE',now())
 ON CONFLICT ("identitySubject") DO UPDATE SET email=excluded.email,"updatedAt"=now()
 WHERE "User".status='ACTIVE' AND "User".role=excluded.role RETURNING id)
 INSERT INTO "Session"(digest,"userId","idToken",expires)
 SELECT $4,id,$5,now()+$6*interval '1 second' FROM member`,
      [
        claims.iss + "#" + claims.sub,
        claims.email.toLowerCase(),
        role,
        digest(session),
        tokens.id_token,
        duration,
      ],
    );
    if (!result.rowCount) throw Error("Inactive account");
    await db.query('DELETE FROM "Session" WHERE digest=$1 OR expires<=now()', [
      await key(),
    ]);
    const response = NextResponse.redirect(
      origin + (admin ? "/admin" : "") + "/dashboard",
    );
    response.cookies.delete("voyara-flow");
    response.cookies.set("voyara", session, {
      ...localCookie,
      maxAge: duration,
    });
    return response;
  } catch {
    const response = NextResponse.redirect(
      origin + (admin ? "/admin" : "") + "/login?error=failed",
    );
    response.cookies.delete("voyara-flow");
    return response;
  }
}
