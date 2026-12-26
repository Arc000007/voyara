import { NextResponse } from "next/server";
import { account, db, origin } from "../identity";
import { places } from "../places";
import { nights, today } from "../dates";
export async function POST(req: Request) {
  const deny = () => new Response(null, { status: 403 });
  if (req.headers.get("origin") !== origin) return deny();
  const user = await account();
  if (!user) return deny();
  const data = await req.formData();
  const get = (field: string) => String(data.get(field) ?? "").trim();
  const action = get("action"),
    id = get("id"),
    admin = user.role === "ADMIN";
  const inventory = ["hotel", "room", "publish", "toggle"].includes(action);
  if ((inventory && !admin) || (action === "reserve" && admin)) return deny();
  const back = (message: string, section = inventory ? "Hotels" : "Bookings") =>
    NextResponse.redirect(
      origin +
        (admin ? "/admin" : "") +
        "/dashboard?" +
        new URLSearchParams({ section, message }),
      303,
    );
  const invalid = () =>
    back("Check the dates, guest count and required details.");
  const client = await db.connect();
  const query = client.query.bind(client);
  let committed = false;
  try {
    await query("BEGIN");
    if (
      action === "reserve" &&
      !(
        await query(
          `SELECT id FROM "User" WHERE id=$1 AND status='ACTIVE' FOR SHARE`,
          [user.id],
        )
      ).rowCount
    )
      return deny();
    if (action === "reserve" || (action === "room" && id))
      await query('SELECT id FROM "Room" WHERE id=$1 FOR UPDATE', [id]);
    if (action === "amend")
      await query(
        'SELECT id FROM "Room" WHERE id=(SELECT room FROM "Booking" WHERE id=$1 AND owner=$2) FOR UPDATE',
        [id, user.id],
      );
    let message = "",
      owner = user.id;
    if (action === "hotel") {
      const fields = [
        get("name"),
        get("destination"),
        get("address"),
        get("description"),
      ];
      if (
        !places.some((p) => p[0] === fields[1]) ||
        fields.some((v, i) => !v || v.length > [100, 60, 200, 800][i])
      )
        return invalid();
      if (id) {
        const r = await query(
          'UPDATE "Hotel" SET name=$1,destination=$2,address=$3,description=$4 WHERE id=$5 AND website IS NULL AND destination=$2',
          [...fields, id],
        );
        if (!r.rowCount) return deny();
      } else
        await query(
          'INSERT INTO "Hotel"(name,destination,address,description) VALUES($1,$2,$3,$4)',
          fields,
        );
      message = "Property saved";
    } else if (action === "publish") {
      const r = await query(
        'UPDATE "Hotel" SET published=$2 WHERE id=$1 AND website IS NULL AND (NOT $2 OR EXISTS(SELECT 1 FROM "Room" WHERE hotel=$1 AND active)) RETURNING name',
        [id, get("active") === "yes"],
      );
      if (!r.rowCount) return deny();
      message = get("active") === "yes" ? "Hotel published" : "Hotel archived";
    } else if (action === "room") {
      const fields = [
        get("label"),
        Number(get("capacity")),
        Number(get("rate")),
      ];
      if (
        !get("label") ||
        get("label").length > 80 ||
        !Number.isInteger(fields[1]) ||
        !Number.isInteger(fields[2])
      )
        return invalid();
      const r = id
        ? await query(
            `UPDATE "Room" SET label=$1,capacity=$2,rate=$3 WHERE id=$4 AND NOT EXISTS(SELECT 1 FROM "Booking" WHERE room=$4 AND status IN ('Confirmed','Checked in') AND guests>$2) RETURNING id`,
            [...fields, id],
          )
        : await query(
            'INSERT INTO "Room"(label,capacity,rate,hotel) SELECT $1,$2,$3,id FROM "Hotel" WHERE id=$4 AND website IS NULL RETURNING id',
            [...fields, get("hotel")],
          );
      if (!r.rowCount)
        return back("Room unavailable or capacity below a reservation.");
      message = "Room saved";
    } else if (action === "toggle") {
      if (
        !(
          await query('UPDATE "Room" SET active=$2 WHERE id=$1', [
            id,
            get("active") === "yes",
          ])
        ).rowCount
      )
        return deny();
      message = "Availability updated";
    } else if (action === "reserve" || action === "amend") {
      const start = get("arrival"),
        end = get("departure"),
        guests = Number(get("guests"));
      if (!nights(start, end) || !Number.isInteger(guests) || guests < 1)
        return invalid();
      if (action === "reserve") {
        const result = await query(
          `INSERT INTO "Booking"(owner,room,arrival,departure,guests,rate)
 SELECT $1,r.id,$2,$3,$4,r.rate FROM "Room" r JOIN "Hotel" h ON h.id=r.hotel
 WHERE r.id=$5 AND r.active AND h.published AND h.website IS NULL AND r.rate=$6 AND r.capacity>=$4 RETURNING id`,
          [owner, start, end, guests, id, get("rate")],
        );
        if (!result.rowCount)
          return back("Price or availability changed. Search again.", "Stays");
        message = "Reservation confirmed";
      } else {
        const result = await query(
          `UPDATE "Booking" b SET arrival=$1,departure=$2,guests=$3 FROM "Room" r,"Hotel" h WHERE b.id=$4 AND b.owner=$5 AND b.status='Confirmed' AND b.arrival>=$6 AND r.id=b.room AND r.capacity>=$3 AND r.active AND h.id=r.hotel AND h.published`,
          [start, end, guests, id, owner, today()],
        );
        if (!result.rowCount) return back("Reservation cannot be changed.");
        message = "Reservation updated";
      }
    } else if (
      action === "cancel" ||
      action === "checkin" ||
      action === "complete"
    ) {
      if (!admin && action !== "cancel") return deny();
      const status =
        action === "cancel"
          ? "Cancelled"
          : action === "checkin"
            ? "Checked in"
            : "Completed";
      const r = await query(
        `UPDATE "Booking" SET status=$1 WHERE id=$2 AND (owner=$3 OR $4) AND
 (($1='Cancelled' AND status='Confirmed' AND (arrival>=$5 OR $4)) OR ($1='Checked in' AND status='Confirmed' AND arrival<=$5 AND departure>$5) OR ($1='Completed' AND status='Checked in')) RETURNING owner`,
        [status, id, owner, admin, today()],
      );
      if (!r.rowCount) return deny();
      owner = r.rows[0].owner;
      message = "Reservation " + status.toLowerCase();
    } else return deny();
    await query('INSERT INTO "Event"(owner,actor,action) VALUES($1,$2,$3)', [
      owner,
      user.email,
      message + " · " + (id || get("name") || get("label")),
    ]);
    await query("COMMIT");
    committed = true;
    return back(message + ".");
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "23P01")
      return back(
        "That room is already reserved for those dates. Choose another stay.",
      );
    if (code === "23505")
      return back("That name already exists. Choose a different name.");
    return invalid();
  } finally {
    try {
      if (!committed) await query("ROLLBACK");
    } finally {
      client.release();
    }
  }
}
