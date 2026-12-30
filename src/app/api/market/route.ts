import { NextResponse } from "next/server";
import { account, db, origin } from "../../identity";
import { today } from "../../dates";
import { places } from "../../places";

export async function POST(req: Request) {
  const deny = () => new Response(null, { status: 403 });
  if (req.headers.get("origin") !== origin) return deny();
  const user = await account();
  if (user?.role !== "USER") return deny();
  const form = await req.formData();
  const field = (k: string) => String(form.get(k) ?? "").trim();
  const action = field("action"),
    owner = user.id,
    id = field("booking"),
    city = field("city"),
    amount = Number(field("amount"));
  const back = (message: string) =>
    NextResponse.redirect(
      origin +
        "/dashboard?" +
        new URLSearchParams({ section: "Market", message }),
      303,
    );
  const client = await db.connect(),
    query = client.query.bind(client);
  let done = false;
  try {
    await query("BEGIN");
    const success = async (message: string) => {
      await query("COMMIT");
      done = true;
      return back(message);
    };
    if (
      !(
        await query(
          `SELECT 1 FROM "User" WHERE id=$1 AND status='ACTIVE' FOR SHARE`,
          [owner],
        )
      ).rowCount
    )
      return deny();
    if (action === "claim") {
      const result = await query(
        'INSERT INTO "MarketWallet"(owner) VALUES ($1) ON CONFLICT DO NOTHING',
        [owner],
      );
      return await success(
        result.rowCount
          ? "10,000 test TRAVEL added."
          : "Starter balance already claimed.",
      );
    }
    if (["favorite", "deposit", "remove"].includes(action)) {
      if (!places.some((p) => p[0] === city)) return deny();
      const wallet = (
        await query('SELECT * FROM "MarketWallet" WHERE owner=$1 FOR UPDATE', [
          owner,
        ])
      ).rows[0];
      if (!wallet) return deny();
      if (action === "favorite") {
        const favorites = new Set<string>(wallet.favorites);
        if (favorites.has(city)) favorites.delete(city);
        else favorites.add(city);
        await query('UPDATE "MarketWallet" SET favorites=$2 WHERE owner=$1', [
          owner,
          [...favorites],
        ]);
        return await success("Favorites updated.");
      }
      if (!Number.isSafeInteger(amount) || amount < 1 || amount > 10000)
        return deny();
      const delta = action === "deposit" ? amount : -amount;
      const position = (wallet.positions[city] ?? 0) + delta;
      if (position < 0 || delta > wallet.balance)
        return back("Insufficient test balance.");
      await query(
        'UPDATE "MarketWallet" SET balance=balance-$2,positions=$3 WHERE owner=$1',
        [
          owner,
          delta,
          JSON.stringify({ ...wallet.positions, [city]: position }),
        ],
      );
      return await success("Test liquidity updated.");
    }
    if (!/^[a-f0-9-]{36}$/.test(id)) return deny();
    const b = (
      await query(
        `SELECT b.owner,b.arrival::text,b.departure::text,b.guests,(b.departure-b.arrival)*b.rate AS total,
 h.destination,r.active AND h.published AND h.website IS NULL AS available
 FROM "Booking" b JOIN "Room" r ON r.id=b.room JOIN "Hotel" h ON h.id=r.hotel
 WHERE b.id=$1 AND b.status='Confirmed' AND b.arrival>$2 AND b.confirmation IS NOT NULL
 FOR UPDATE OF b`,
        [id, today()],
      )
    ).rows[0];
    if (!b) return back("This booking is unavailable or expired.");
    if (action === "buy" ? b.owner === owner : b.owner !== owner) return deny();
    if (action === "refund") {
      const r = await query(
        'UPDATE "SandboxCharge" SET refunded=now() WHERE booking=$1 AND refunded IS NULL',
        [id],
      );
      if (!r.rowCount) return deny();
      return await success("Simulation refunded.");
    }
    if (action === "withdraw") {
      if (
        !(
          await query(
            'UPDATE "MarketTicket" SET offer=NULL,price=NULL WHERE booking=$1 AND offer IS NOT NULL',
            [id],
          )
        ).rowCount
      )
        return deny();
      return await success("Listing withdrawn.");
    }
    if (
      !b.available ||
      (
        await query(
          'SELECT 1 FROM "Dispute" WHERE booking=$1 AND resolved IS NULL',
          [id],
        )
      ).rowCount
    )
      return back("Inventory unavailable or under review.");
    const t = (
      await query('SELECT * FROM "MarketTicket" WHERE booking=$1', [id])
    ).rows[0];
    if (action === "checkout") {
      if (
        t?.offer ||
        b.total !== amount ||
        field("arrival") !== b.arrival ||
        Number(field("guests")) !== b.guests ||
        field("departure") !== b.departure
      )
        return back("Booking changed or listed. Review your stay.");
      if (field("outcome") === "decline")
        return back("Simulated decline. Nothing charged.");
      if (field("outcome") !== "approve") return deny();
      const result = await query(
        'INSERT INTO "SandboxCharge"(booking,amount) VALUES($1,$2) ON CONFLICT DO NOTHING',
        [id, b.total],
      );
      return await success(
        result.rowCount
          ? "Sandbox checkout approved."
          : "Checkout already recorded.",
      );
    }
    if (
      (
        await query(
          'SELECT 1 FROM "SandboxCharge" WHERE booking=$1 AND refunded IS NULL',
          [id],
        )
      ).rowCount
    )
      return back("Refund the simulated charge first.");
    if (action === "convert" && !t) {
      await query('INSERT INTO "MarketTicket"(booking) VALUES($1)', [id]);
      return await success("Stay ticket created.");
    }
    if (!t) return deny();
    if (
      action === "list" &&
      !t.offer &&
      Number.isInteger(amount) &&
      amount >= 1 &&
      amount <= 10000
    ) {
      if (
        !(await query('SELECT 1 FROM "MarketWallet" WHERE owner=$1', [owner]))
          .rowCount
      )
        return deny();
      await query(
        'UPDATE "MarketTicket" SET offer=gen_random_uuid(),price=$2 WHERE booking=$1',
        [id, amount],
      );
      return await success("Ticket listed.");
    }
    if (
      action !== "buy" ||
      !t.offer ||
      field("offer") !== t.offer ||
      amount !== t.price
    )
      return deny();
    if (
      !(
        await query(
          `SELECT 1 FROM "User" WHERE id=$1 AND status='ACTIVE' FOR SHARE`,
          [b.owner],
        )
      ).rowCount
    )
      return deny();
    const wallets = (
      await query(
        'SELECT * FROM "MarketWallet" WHERE owner=ANY($1::uuid[]) ORDER BY owner FOR UPDATE',
        [[owner, b.owner]],
      )
    ).rows;
    if (
      wallets.length !== 2 ||
      wallets.find((w) => w.owner === owner).balance < amount
    )
      return back("Claim a wallet and check your balance.");
    const fee = Math.floor(amount / 100);
    await query('UPDATE "MarketWallet" SET balance=balance-$2 WHERE owner=$1', [
      owner,
      amount,
    ]);
    await query('UPDATE "MarketWallet" SET balance=balance+$2 WHERE owner=$1', [
      b.owner,
      amount - fee,
    ]);
    // Preserve the seller's confirmation and never copy their private requests.
    await query(`UPDATE "Booking" SET status='Cancelled' WHERE id=$1`, [id]);
    const bought = (
      await query(
        'INSERT INTO "Booking"(owner,room,arrival,departure,guests,rate) SELECT $1,room,arrival,departure,guests,rate FROM "Booking" WHERE id=$2 RETURNING id',
        [owner, id],
      )
    ).rows[0].id;
    await query('UPDATE "MarketTicket" SET booking=$2 WHERE booking=$1', [
      id,
      bought,
    ]);
    await query(
      'INSERT INTO "MarketSale"(token,sold,bought,city,price,fee) VALUES($1,$2,$3,$4,$5,$6)',
      [t.token, id, bought, b.destination, amount, fee],
    );
    return await success("Ticket transferred. See Bookings for your stay.");
  } catch {
    return back("Could not complete this simulation. Refresh and retry.");
  } finally {
    try {
      if (!done) await query("ROLLBACK");
    } finally {
      client.release();
    }
  }
}
