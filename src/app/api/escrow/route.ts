import { createHash } from "node:crypto";
import { account, db, origin } from "../../identity";
import { replayStay } from "../../visit";
const digest = (values: unknown[]) =>
  "0x" + createHash("sha256").update(JSON.stringify(values)).digest("hex");
export async function POST(req: Request) {
  const deny = () => new Response(null, { status: 403 });
  if (req.headers.get("origin") !== origin) return deny();
  const user = await account();
  if (user?.role !== "USER") return deny();
  const id = (await req.json().catch(() => null))?.id;
  if (typeof id !== "string" || id.length !== 36) return deny();
  const lookup = async () =>
    (
      await db.query(
        `SELECT b.id,b.arrival::text,b.departure::text,b.rate,b.guests,(b.departure-b.arrival)*b.rate AS amount,v.id AS vendor,d.id AS dispute,d.payout FROM "Booking" b
JOIN "Room" r ON r.id=b.room JOIN "Vendor" v ON v.hotel=r.hotel JOIN "User" u ON u.id=v.owner
LEFT JOIN "Dispute" d ON d.booking=b.id WHERE (d.id IS NULL OR (d.resolved IS NOT NULL AND d.vendor=v.id AND d.amount=(b.departure-b.arrival)*b.rate)) AND b.id::text=$1 AND b.owner=$2 AND b.status='Completed' AND b.confirmation IS NOT NULL AND v.state='Verified' AND v.owner<>b.owner AND v.verified<=b.created AND u.duty='VENDOR' AND u.status='ACTIVE'`,
        [id, user.id],
      )
    ).rows[0];
  const booking = await lookup();
  if (!booking) return deny();
  const ref = digest(["voyara:replay:v1", booking]);
  const receipt = await replayStay({
    ref,
    amount: booking.amount,
    disputed: !!booking.dispute,
    payout: booking.payout ?? booking.amount,
    vendor: digest([booking.vendor]),
  });
  if (
    !receipt ||
    receipt.ref !== ref ||
    receipt.payout !== (booking.payout ?? booking.amount) ||
    receipt.refund + receipt.payout !== booking.amount ||
    digest(["voyara:replay:v1", await lookup()]) !== ref
  )
    return new Response(null, { status: 409 });
  return Response.json(receipt);
}
