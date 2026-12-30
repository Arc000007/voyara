import { db } from "./identity";
// Link review to the exact wallet proved by the vendor account, without retaining its address.
const fingerprint = "encode(sha256(convert_to(w.address,'UTF8')),'hex')";
export const reviewedPayee = `(SELECT left(w.address,6)||'…'||right(w.address,4) FROM "Wallet" w
 WHERE w.owner=v.owner AND w.network='EVM' AND w.address ~ '^0x[0-9a-fA-F]{40}$'
 AND w.address !~ '^0x0{40}$' AND v.history->-1->>'enrollment'=w.enrollment::text AND v.history->-1->>'walletProof'=${fingerprint})`;
export async function vendorAction(
  owner: string,
  admin: boolean,
  field: (name: string) => string,
) {
  const action = field("action"),
    id = field("id");
  if (action === "vendorRegister" && !admin) {
    const brand = field("brand"),
      identity = field("identity"),
      description = field("description");
    if (
      !brand ||
      brand.length > 80 ||
      !identity ||
      identity.length > 160 ||
      !description ||
      description.length > 500
    )
      return false;
    return (
      await db.query(
        `INSERT INTO "Vendor"(owner,hotel,brand,identity,description)
SELECT u.id,h.id,$3,$4,$5 FROM "User" u CROSS JOIN "Hotel" h
WHERE u.id=$1 AND u.duty='VENDOR' AND u.status='ACTIVE' AND h.id::text=$2 AND h.website IS NULL AND h.published ON CONFLICT DO NOTHING`,
        [owner, field("hotel"), brand, identity, description],
      )
    ).rowCount;
  }
  if (!id) return false;
  if (action === "vendorRate" && !admin) {
    const stars = Number(field("stars"));
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) return false;
    return (
      await db.query(
        `INSERT INTO "Rating"(vendor,booking,stars)
SELECT v.id,b.id,$4 FROM "Vendor" v JOIN "Room" r ON r.hotel=v.hotel JOIN "Booking" b ON b.room=r.id JOIN "User" u ON u.id=v.owner
WHERE v.id=$1 AND v.owner<>$2 AND b.owner=$2 AND b.id::text=$3 AND b.status='Completed' AND b.created>=v.verified
AND v.state='Verified' AND u.duty='VENDOR' AND u.status='ACTIVE' ON CONFLICT DO NOTHING`,
        [id, owner, field("booking"), stars],
      )
    ).rowCount;
  }
  const reason = field("reason");
  if (
    !admin ||
    !reason ||
    reason.length > 200 ||
    !["vendorVerify", "vendorSuspend"].includes(action)
  )
    return false;
  const verify = action === "vendorVerify";
  return (
    await db.query(
      `UPDATE "Vendor" v SET state=$2,verified=CASE WHEN $2='Verified' THEN now() ELSE NULL END,
history=history||jsonb_build_array(jsonb_build_object('actor',$3::uuid,'at',now(),'decision',$2::text,'reason',$4::text,'enrollment',(SELECT w.enrollment FROM "Wallet" w WHERE w.owner=v.owner AND w.network='EVM' AND $2='Verified'),'walletProof',(SELECT ${fingerprint} FROM "Wallet" w WHERE w.owner=v.owner AND w.network='EVM' AND $2='Verified')))
WHERE v.id=$1 AND v.state<>$2 AND ($2='Suspended' OR EXISTS (SELECT 1 FROM "User" u WHERE u.id=v.owner AND u.status='ACTIVE' AND u.duty='VENDOR'))`,
      [id, verify ? "Verified" : "Suspended", owner, reason],
    )
  ).rowCount;
}
