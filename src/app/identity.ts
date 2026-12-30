import type { Duty } from "./access";
import * as oidc from "openid-client";
import { Pool } from "pg";
import { cookies } from "next/headers";
import { createHash } from "node:crypto";
import { serviceOrigins } from "./origins";
const { origin, issuer, secure } = serviceOrigins(
  process.env.VOYARA_ORIGIN,
  process.env.VOYARA_IDENTITY_ORIGIN,
);
export { origin };
export const callback = origin + "/auth/callback";
export const localCookie = {
  httpOnly: true,
  secure,
  sameSite: "lax",
  path: "/",
} as const;
export const db = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
});
export function config(admin: boolean) {
  return oidc.discovery(
    new URL(issuer + "/realms/" + (admin ? "voyara-admin" : "voyara")),
    "voyara-web",
    { token_endpoint_auth_method: "none" },
    oidc.None(),
    { execute: secure ? [] : [oidc.allowInsecureRequests] },
  );
}
export function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
export async function key() {
  return digest((await cookies()).get("voyara")?.value || "");
}
export async function account(passive = false) {
  if (!(await cookies()).get("voyara")?.value) return undefined;
  const result = await db.query(
    passive
      ? `SELECT u.id,u.email,u.role,u.name,u.saved,u.zone,u."accessZone",u.duty,s.handle FROM "Session" s JOIN "User" u ON u.id=s."userId" WHERE s.digest=$1 AND u.status='ACTIVE' AND expires>now() AND seen>now()-CASE WHEN role='ADMIN' THEN interval '15 minutes' ELSE interval '1 hour' END`
      : `UPDATE "Session" s SET seen=now() FROM "User" u
 WHERE s.digest=$1 AND u.id=s."userId" AND u.status='ACTIVE' AND expires>now()
 AND seen>now()-CASE WHEN role='ADMIN' THEN interval '15 minutes' ELSE interval '1 hour' END
 RETURNING u.id,u.email,u.role,u.name,u.saved,u.zone,u."accessZone",u.duty,s.handle`,
    [await key()],
  );
  return result.rows[0] as
    | {
        id: string;
        name: string;
        zone: string;
        accessZone: number;
        duty: Duty | null;
        handle: string;
        saved: string[];
        email: string;
        role: "ADMIN" | "USER";
      }
    | undefined;
}
