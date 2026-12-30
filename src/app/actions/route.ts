import { vendorAction } from "../vendor";
import { complaint } from "../complaint";
import { cities, sectors, categories } from "../cities";
import { accessZones, duties, zones } from "../access";
import { NextResponse } from "next/server";
import { account, db, key, origin } from "../identity";
import { places } from "../places";

export async function POST(req: Request) {
  const denied = () => new Response(null, { status: 403 });
  if (req.headers.get("origin") !== origin) return denied();
  const user = await account();
  if (!user) return denied();
  const admin = user.role === "ADMIN";
  const data = await req.formData();
  const field = (k: string) => String(data.get(k) ?? "").trim();
  const action = field("action"),
    id = field("id"),
    name = field("name");
  const section = field("section");
  const home = origin + (admin ? "/admin" : "") + "/dashboard";
  const back = (message: string) =>
    NextResponse.redirect(
      home + "?" + new URLSearchParams({ section, message }),
      303,
    );
  const invalid = () => back("Please check your entries and try again.");
  if (id && !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))
    return invalid();
  const owner = user.id;
  try {
    if (action === "openDispute" && !admin && id) {
      const reason = field("reason");
      if (!reason || reason.length > 500) return invalid();
      const r = await db.query(
        `INSERT INTO "Dispute"(booking,vendor,reason,policy,amount) SELECT b.id,v.id,$3,'Local arbitration v1 · Split up to the booked amount · No cash settlement',(b.departure-b.arrival)*b.rate FROM "Booking" b JOIN "Room" r ON r.id=b.room JOIN "Vendor" v ON v.hotel=r.hotel JOIN "User" u ON u.id=v.owner WHERE b.id=$1 AND b.owner=$2 AND b.status IN ('Checked in','Completed') AND v.state='Verified' AND v.verified<=b.created AND v.owner<>$2 AND u.duty='VENDOR' AND u.status='ACTIVE' ON CONFLICT DO NOTHING`,
        [id, owner, reason],
      );
      return r.rowCount ? back("Dispute opened.") : denied();
    }
    if (action === "resolveDispute" && admin && id) {
      const refund = Number(field("refund")),
        decision = field("decision");
      if (
        !field("refund") ||
        !Number.isSafeInteger(refund) ||
        refund < 0 ||
        !decision ||
        decision.length > 500
      )
        return invalid();
      const r = await db.query(
        'UPDATE "Dispute" SET resolved=now(),decision=$2,refund=$3,payout=amount-$3 WHERE id=$1 AND resolved IS NULL AND amount>=$3',
        [id, decision, refund],
      );
      return r.rowCount ? back("Decision recorded.") : denied();
    }
    if (action.startsWith("vendor"))
      return (await vendorAction(owner, admin, field))
        ? back("Vendor record updated.")
        : denied();
    if (action.startsWith("case")) {
      const message = await complaint(user, field);
      return message ? back(message) : denied();
    }
    if (action === "reportIncident") {
      if (admin) return denied();
      const kind = field("kind"),
        note = field("note"),
        location = field("location");
      if (
        !["Panic", "Zone", "Anomaly"].includes(kind) ||
        note.length > 400 ||
        (location && !/^-?\d{1,2}\.\d{5},-?\d{1,3}\.\d{5}$/.test(location))
      )
        return invalid();
      if (
        location &&
        location.split(",").some((n, i) => Math.abs(Number(n)) > (i ? 180 : 90))
      )
        return invalid();
      const sent = await db.query(
        'INSERT INTO "Incident"(owner,kind,note,location) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',
        [owner, kind, note, location || null],
      );
      return back(
        sent.rowCount
          ? "Queued in Voyara. Awaiting operator."
          : "An open report already exists.",
      );
    }
    if (
      [
        "delivered",
        "dispatch",
        "acknowledge",
        "escalate",
        "resolve",
        "clearLocation",
      ].includes(action)
    ) {
      if (!id) return invalid();
      let result;
      if (action === "dispatch" && admin) {
        result = await db.query(
          `UPDATE "Incident" i SET operator=u.id,delivered=NULL,acknowledged=NULL FROM "User" u WHERE i.id=$1 AND i.resolved IS NULL AND u.id::text=$2 AND u.status='ACTIVE' AND u.duty='OPERATOR' AND u.id<>i.owner AND i.operator IS DISTINCT FROM u.id`,
          [id, field("operator")],
        );
      } else if (action === "delivered" && user.duty === "OPERATOR") {
        const result = await db.query(
          `UPDATE "Incident" SET delivered=coalesce(delivered,now()) WHERE id=$1 AND operator=$2 AND resolved IS NULL AND EXISTS(SELECT 1 FROM "User" WHERE id=$2 AND status='ACTIVE' AND duty='OPERATOR')`,
          [id, owner],
        );
        return result.rowCount ? new Response(null, { status: 204 }) : denied();
      } else if (action === "clearLocation" && !admin) {
        result = await db.query(
          'UPDATE "Incident" SET location=NULL WHERE id=$1 AND owner=$2',
          [id, owner],
        );
      } else if (action === "escalate" && !admin) {
        result = await db.query(
          'UPDATE "Incident" SET escalated=now() WHERE id=$1 AND owner=$2 AND resolved IS NULL AND escalated IS NULL',
          [id, owner],
        );
      } else if (
        user.duty === "OPERATOR" &&
        (action === "acknowledge" || action === "resolve")
      ) {
        const ack = action === "acknowledge";
        result = await db.query(
          `UPDATE "Incident" SET ${ack ? "delivered=coalesce(delivered,now()),acknowledged=now()" : "resolved=now(),location=NULL"} WHERE id=$1 AND operator=$2 AND resolved IS NULL AND acknowledged IS ${ack ? "" : "NOT"} NULL AND EXISTS(SELECT 1 FROM "User" WHERE id=$2 AND duty='OPERATOR' AND status='ACTIVE')`,
          [id, owner],
        );
      }
      if (!result?.rowCount) return denied();
      return back("Report updated.");
    }
    if (action === "removeMonth" || action === "addMonth") {
      if (!admin) return denied();
      if (action === "removeMonth") {
        if (
          !id ||
          !(await db.query('DELETE FROM "CrimeMonth" WHERE id=$1', [id]))
            .rowCount
        )
          return invalid();
        return back("Historical counts withdrawn.");
      }
      const city = field("city"),
        period = field("period"),
        source = field("source"),
        license = field("license");
      if (
        field("reviewed") !== "yes" ||
        !Object.hasOwn(cities, city) ||
        !/^\d{4}-(0[1-9]|1[0-2])$/.test(period) ||
        period >= new Date().toISOString().slice(0, 7)
      )
        return invalid();
      for (const link of [source, license]) {
        if (link.length > 600 || !URL.canParse(link)) return invalid();
        const u = new URL(link);
        if (
          u.protocol !== "https:" ||
          u.username ||
          u.password ||
          u.search ||
          u.hash
        )
          return invalid();
      }
      const values = sectors.map((s) => field(s));
      if (
        !values.some(Boolean) ||
        values.some((v) => v && (!/^\d{1,7}$/.test(v) || Number(v) > 1000000))
      )
        return invalid();
      const counts = values.map((v) => (v ? Number(v) : null));
      const saved = await db.query(
        `INSERT INTO "CrimeMonth"(city,period,source,license,counts) VALUES ($1,$2,$3,$4,$5::jsonb) ON CONFLICT DO NOTHING`,
        [city, period, source, license, JSON.stringify(counts)],
      );
      return back(
        saved.rowCount
          ? "Historical counts published."
          : "Month already recorded. Withdraw the old entry before replacing it.",
      );
    }
    if (action === "publishAdvisory" || action === "withdrawAdvisory") {
      if (!admin) return denied();
      if (action === "withdrawAdvisory") {
        if (
          !id ||
          !(
            await db.query(
              'UPDATE "Advisory" SET withdrawn=now() WHERE id=$1 AND withdrawn IS NULL',
              [id],
            )
          ).rowCount
        )
          return invalid();
        return back("Report withdrawn.");
      }
      const city = field("city"),
        sector = field("sector"),
        category = field("category"),
        headline = field("headline"),
        source = field("source"),
        reported = Date.parse(field("reported") + "Z");
      if (
        !Object.hasOwn(cities, city) ||
        !sectors.includes(sector) ||
        !categories.includes(category) ||
        !headline ||
        headline.length > 160 ||
        source.length > 1000 ||
        !URL.canParse(source) ||
        !Number.isFinite(reported) ||
        new Date(reported).toISOString().slice(0, 16) !== field("reported") ||
        reported > Date.now() ||
        reported < Date.now() - 30 * 86400000
      )
        return invalid();
      const url = new URL(source);
      if (
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        field("reviewed") !== "yes"
      )
        return invalid();
      url.hash = "";
      for (const key of [...url.searchParams.keys()])
        if (/^utm_/i.test(key)) url.searchParams.delete(key);
      const publication = await db.query(
        'INSERT INTO "Advisory"(city,sector,category,headline,source,critical,reported,author) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(city,source,headline) DO NOTHING',
        [
          city,
          sector,
          category,
          headline,
          url.href,
          field("critical") === "yes",
          new Date(reported),
          owner,
        ],
      );
      return back(
        publication.rowCount
          ? "Report published."
          : "This report is already recorded.",
      );
    }
    if (action === "profile") {
      const zone = field("zone") || user.zone;
      if (!zones.includes(zone) || !name || name.length > 60) return invalid();
      await db.query(
        'UPDATE "User" SET name=$1,zone=$3,"updatedAt"=now() WHERE id=$2',
        [name, owner, zone],
      );
    } else if (action === "endSession") {
      if (
        !id ||
        !(
          await db.query(
            'DELETE FROM "Session" WHERE handle=$1 AND "userId"=$2 AND digest<>$3',
            [id, owner, await key()],
          )
        ).rowCount
      )
        return denied();
      return back("Session signed out.");
    } else if (action === "sessions") {
      await db.query('DELETE FROM "Session" WHERE "userId"=$1 AND digest<>$2', [
        owner,
        await key(),
      ]);
      return back("Other app sessions signed out.");
    } else if (admin || action === "requestDeletion") {
      const requesting = action === "requestDeletion";
      if (requesting && (admin || field("confirm") !== "DELETE" || id))
        return denied();
      if (!requesting && !id) return invalid();
      const targetId = requesting ? owner : id;
      const accessZone = Number(field("accessZone") || 1);
      if (action === "assign" && !accessZones.includes(accessZone))
        return invalid();
      const duty = field("duty");
      if (
        action === "assign" &&
        duty !== "NONE" &&
        !Object.hasOwn(duties, duty)
      )
        return denied();
      const labels: Record<string, string> = {
        assign:
          duty === "NONE"
            ? "Duty removed"
            : "Duty assigned · " + duty + " · Zone " + accessZone,
        requestDeletion: "Deletion requested",
        erase: "App data erased",
        suspend: "Account suspended",
        activate: "Account reactivated",
        revoke: "Sessions revoked",
        reply: "Support request answered",
      };
      if (!Object.hasOwn(labels, action)) return denied();
      const reply = field("reply");
      if (action === "reply" && (!reply || reply.length > 1200))
        return invalid();
      const client = await db.connect();
      try {
        await client.query("BEGIN");
        let target;
        if (requesting || action === "erase") {
          const status = requesting ? "ACTIVE" : "DELETION_REQUESTED";
          const locked = await client.query(
            `SELECT id FROM "User" WHERE role='USER' AND id=$1 AND status=$2 FOR UPDATE`,
            [targetId, status],
          );
          if (
            !locked.rowCount ||
            (action === "erase" && field("confirm") !== "ERASE")
          ) {
            await client.query("ROLLBACK");
            return denied();
          }
          if (
            (
              await client.query(
                `SELECT 1 FROM "Booking" WHERE owner=$1 AND status IN ('Confirmed','Checked in') LIMIT 1`,
                [targetId],
              )
            ).rowCount
          ) {
            await client.query("ROLLBACK");
            return back("Resolve confirmed or checked-in bookings first.");
          }
          if (!requesting) {
            for (const table of [
              "Evidence",
              "AlertRead",
              "MarketWallet",
              "Vendor",
              "Complaint",
              "Incident",
              "Trip",
              "Wallet",
              "Passport",
              "Ticket",
              "Contact",
              "Conversation",
              "Booking",
              "Event",
            ])
              await client.query('DELETE FROM "' + table + '" WHERE owner=$1', [
                targetId,
              ]);
          }
          target = await client.query(
            requesting
              ? `UPDATE "User" SET duty=NULL,status='DELETION_REQUESTED',"updatedAt"=now() WHERE id=$1 RETURNING id AS owner`
              : `UPDATE "User" SET status='DELETED',name='',email=id::text||'@deleted.invalid',saved='{}',zone='UTC',"updatedAt"=now() WHERE id=$1 RETURNING id AS owner`,
            [targetId],
          );
        } else if (action === "assign") {
          target = await client.query(
            `UPDATE "User" SET duty=$1,"accessZone"=$3,"updatedAt"=now() WHERE role='USER' AND status='ACTIVE' AND id=$2 RETURNING id AS owner`,
            [duty === "NONE" ? null : duty, id, accessZone],
          );
        } else
          target =
            action === "reply"
              ? await client.query(
                  'UPDATE "Ticket" SET reply=$1 WHERE id=$2 AND reply IS NULL RETURNING owner',
                  [reply, id],
                )
              : await client.query(
                  `UPDATE "User" SET duty=CASE WHEN $1='suspend' THEN NULL ELSE duty END,status=CASE WHEN $1='suspend' THEN 'SUSPENDED'::"AccountStatus" WHEN $1='activate' THEN 'ACTIVE'::"AccountStatus" ELSE status END,"updatedAt"=now()
 WHERE role='USER' AND id=$2 AND (($1='activate' AND status='SUSPENDED') OR ($1 IN ('revoke','suspend') AND status='ACTIVE')) RETURNING id AS owner`,
                  [action, id],
                );
        if (!target.rowCount) {
          await client.query("ROLLBACK");
          return back("Record already changed. Refresh and try again.");
        }
        if (
          action === "suspend" ||
          requesting ||
          (action === "assign" && duty !== "VENDOR")
        ) {
          await client.query(
            `UPDATE "Vendor" SET state='Suspended', verified=NULL,
history=history||jsonb_build_array(jsonb_build_object('actor',$2::uuid,'at',now(),'decision','Suspended','reason','Vendor access removed'))
WHERE owner=$1 AND state='Verified'`,
            [targetId, user.id],
          );
        }
        if (action !== "reply" && action !== "activate")
          await client.query('DELETE FROM "Session" WHERE "userId"=$1', [
            targetId,
          ]);
        await client.query(
          'INSERT INTO "Event"(owner,actor,action) VALUES($1,$2,$3)',
          [target.rows[0].owner, user.email, labels[action]],
        );
        await client.query("COMMIT");
        if (requesting) {
          const response = NextResponse.redirect(
            origin + "/login?deletion=requested",
            303,
          );
          response.cookies.delete("voyara");
          return response;
        }
        return back(labels[action] + ".");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    } else if (action === "save") {
      if (!places.some((p) => p[0] === name)) return invalid();
      const result = await db.query(
        `UPDATE "User" SET saved=CASE WHEN $1 THEN array_append(array_remove(saved,$2),$2) ELSE array_remove(saved,$2) END WHERE id=$3 RETURNING saved`,
        [field("add") === "true", name, owner],
      );
      if (!section) return Response.json(result.rows[0].saved);
    } else if (action === "ticket") {
      const text = field("message");
      if (!text || text.length > 1200) return invalid();
      await db.query('INSERT INTO "Ticket"(owner,message) VALUES($1,$2)', [
        owner,
        text,
      ]);
      return back("Request submitted.");
    } else if (action === "trip") {
      const start = field("start"),
        finish = field("finish"),
        notes = field("notes");
      if (
        !name ||
        name.length > 100 ||
        notes.length > 1000 ||
        ![start, finish].every(
          (x) => /^\d{4}-\d\d-\d\d$/.test(x) && Number.isFinite(Date.parse(x)),
        ) ||
        finish < start
      )
        return invalid();
      const result = id
        ? await db.query(
            'UPDATE "Trip" SET destination=$1,start=$2,finish=$3,notes=$4 WHERE owner=$5 AND id=$6',
            [name, start, finish, notes, owner, id],
          )
        : await db.query(
            'INSERT INTO "Trip"(destination,start,finish,notes,owner) VALUES($1,$2,$3,$4,$5)',
            [name, start, finish, notes, owner],
          );
      if (!result.rowCount) return denied();
    } else if (action === "contact") {
      const phone = field("phone");
      if (
        !name ||
        name.length > 60 ||
        !/^\+?[\d ()-]{7,24}$/.test(phone) ||
        phone.replace(/\D/g, "").length < 7
      )
        return invalid();
      const result = id
        ? await db.query(
            'UPDATE "Contact" SET name=$1,phone=$2 WHERE owner=$3 AND id=$4',
            [name, phone, owner, id],
          )
        : await db.query(
            'INSERT INTO "Contact"(name,phone,owner) VALUES($1,$2,$3)',
            [name, phone, owner],
          );
      if (!result.rowCount) return denied();
    } else if (action === "deleteTrip" || action === "deleteContact") {
      const table = action === "deleteTrip" ? "Trip" : "Contact";
      if (
        !id ||
        !(
          await db.query(
            'DELETE FROM "' + table + '" WHERE owner=$1 AND id=$2',
            [owner, id],
          )
        ).rowCount
      )
        return denied();
      return back("Removed.");
    } else return denied();
    return back("Changes saved.");
  } catch {
    return back("Could not save changes. Check your entries and retry.");
  }
}
