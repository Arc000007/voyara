import { createHash } from "node:crypto";
import { db } from "./identity";
// CIDv1, raw block, SHA-256 multihash, base32 lower case.
function cid(bytes: string) {
  const alphabet = "abcdefghijklmnopqrstuvwxyz234567";
  const data = Buffer.concat([
    Buffer.from([1, 85, 18, 32]),
    createHash("sha256").update(bytes).digest(),
  ]);
  let bits = 0,
    value = 0,
    out = "b";
  for (const byte of data) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += alphabet[(value >>> bits) & 31];
    }
  }
  return out + (bits ? alphabet[(value << (5 - bits)) & 31] : "");
}
export async function publicBlock(
  hotel: string | null,
  expected: string | null,
  register: boolean,
) {
  const row = (
    await db.query(
      `SELECT h.id,h.name,h.destination,h.city,h.description,h.amenities,
(SELECT v.brand FROM "Vendor" v JOIN "User" u ON u.id=v.owner WHERE v.hotel=h.id AND v.state='Verified' AND u.status='ACTIVE' AND u.duty='VENDOR') AS vendor,
(SELECT json_agg(json_build_object('label',r.label,'capacity',r.capacity) ORDER BY r.label) FROM "Room" r WHERE r.hotel=h.id AND r.active) rooms
FROM "Hotel" h WHERE h.id::text=$1 AND h.published AND h.website IS NULL`,
      [hotel],
    )
  ).rows[0];
  if (!row) return new Response(null, { status: 404 });
  const body = JSON.stringify({
    ...row,
    policy:
      "Free cancellation through arrival day before check-in, India time.",
  });
  const hash = cid(body);
  if (expected !== null && expected !== hash)
    return new Response(null, { status: 410 });
  if (register)
    await db.query(
      'INSERT INTO "PublicBlock"(hotel,cid) VALUES($1,$2) ON CONFLICT(hotel) DO UPDATE SET cid=excluded.cid WHERE "PublicBlock".cid<>excluded.cid',
      [row.id, hash],
    );
  return new Response(body, {
    headers: {
      "Content-Type": "application/json",
      "X-Content-CID": hash,
      "X-Ipfs-Path": "/ipfs/" + hash,
      "Content-Location": "/ipfs/" + hash,
      "Cache-Control": "no-store",
      "Content-Disposition": 'attachment; filename="' + hash + '.json"',
    },
  });
}
