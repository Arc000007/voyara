import { reviewedPayee } from "./vendor";
import { db } from "./identity";
import "./nearby.css";
import "./safety.css";
export default async function Vendors({
  admin,
  owner,
  eligible,
  q,
}: {
  admin: boolean;
  owner: string;
  eligible: boolean;
  q: string;
}) {
  const { rows } = await db.query(
    `SELECT v.*,h.name,h.destination,u.email,u.status,u.duty,
 CASE WHEN v.state='Verified' AND u.status='ACTIVE' AND u.duty='VENDOR' THEN ${reviewedPayee} END AS payee,
 (SELECT left(w.address,6)||'…'||right(w.address,4) FROM "Wallet" w WHERE w.owner=v.owner AND w.network='EVM') AS linked,
(SELECT round(avg(stars),1) FROM "Rating" WHERE vendor=v.id) AS rating,
(SELECT count(*) FROM "Rating" WHERE vendor=v.id) AS reviews
FROM "Vendor" v JOIN "Hotel" h ON v.hotel=h.id JOIN "User" u ON v.owner=u.id
WHERE ($1 OR v.owner=$2 OR (v.state='Verified' AND u.status='ACTIVE' AND u.duty='VENDOR' AND h.published))
AND (v.brand ILIKE $3 OR h.name ILIKE $3 OR h.destination ILIKE $3)
ORDER BY v.brand`,
    [admin, owner, "%" + q + "%"],
  );
  const properties =
    eligible && !q && !rows.some((v) => v.owner === owner)
      ? (
          await db.query(
            'SELECT id,name,destination FROM "Hotel" WHERE published AND website IS NULL ORDER BY name',
          )
        ).rows
      : [];
  const stays = admin
    ? []
    : (
        await db.query(
          `SELECT b.id,b.departure::text,v.id AS vendor FROM "Booking" b JOIN "Room" r ON b.room=r.id JOIN "Vendor" v ON v.hotel=r.hotel
WHERE b.owner=$1 AND b.status='Completed' AND b.created>=v.verified AND NOT EXISTS(SELECT 1 FROM "Rating" WHERE booking=b.id)`,
          [owner],
        )
      ).rows;
  return (
    <section className="near safety-brief">
      <h2>Vendor directory</h2>
      <p>
        Local account reviews only. Verification does not authorize payments.
      </p>
      <form>
        <input type="hidden" name="section" value="Vendors" />
        <label>
          Search vendors
          <input name="q" defaultValue={q} />
        </label>
        <button>Search</button>
      </form>
      {!!properties.length && (
        <details open>
          <summary>Register a business</summary>
          <form action="/actions" method="post">
            <input type="hidden" name="section" value="Vendors" />
            <label>
              Property
              <select name="hotel">
                {properties.map((h) => (
                  <option value={h.id} key={h.id}>
                    {h.name} · {h.destination}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Business name
              <input name="brand" required maxLength={80} />
            </label>
            <label>
              Private review reference
              <input required name="identity" maxLength={160} />
            </label>
            <label>
              Public description
              <input name="description" required maxLength={500} />
            </label>
            <button name="action" value="vendorRegister">
              Register vendor
            </button>
          </form>
        </details>
      )}
      {!rows.length && <p>No matching vendors.</p>}
      {rows.map((v) => (
        <article key={v.id}>
          <small>
            {v.state} · {v.destination} · {v.name}
          </small>
          <h3>{v.brand}</h3>
          <p>{v.description}</p>
          {v.state === "Verified" && (
            <p>
              {v.payee
                ? "Account-linked payee · " + v.payee
                : "Payee unverified"}
            </p>
          )}
          <strong>
            {v.rating
              ? v.rating + " / 5 · " + v.reviews + " ratings"
              : "No ratings yet"}
          </strong>
          {(admin || owner === v.owner) && (
            <p>Private reference · {v.identity}</p>
          )}
          {admin && (
            <>
              <p>
                {v.email} · {v.status} · {v.duty ?? "No duty"} · Current EVM
                link {v.linked ?? "unavailable"}
              </p>
              {v.history.map(
                (
                  h: {
                    at: string;
                    actor: string;
                    decision: string;
                    reason: string;
                  },
                  i: number,
                ) => (
                  <p key={i}>
                    {h.at} · {h.actor} · {h.decision} · {h.reason}
                  </p>
                ),
              )}
              <form method="post" action="/actions">
                <input type="hidden" name="section" value="Vendors" />
                <input type="hidden" name="id" value={v.id} />
                <label>
                  Review reason
                  <input required name="reason" maxLength={200} />
                </label>
                {v.state !== "Verified" && (
                  <button name="action" value="vendorVerify">
                    Verify vendor
                  </button>
                )}
                {v.state !== "Suspended" && (
                  <button name="action" value="vendorSuspend">
                    Suspend vendor
                  </button>
                )}
              </form>
            </>
          )}
          {v.owner !== owner &&
            stays
              .filter((b) => b.vendor === v.id)
              .map((b) => (
                <form key={b.id} method="post" action="/actions">
                  <input type="hidden" name="section" value="Vendors" />
                  <input type="hidden" name="id" value={v.id} />
                  <input type="hidden" name="booking" value={b.id} />
                  <label>
                    Stay ending {b.departure}
                    <select name="stars" required defaultValue="">
                      <option value="" disabled>
                        Choose stars
                      </option>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                  <button name="action" value="vendorRate">
                    Rate stay
                  </button>
                </form>
              ))}
        </article>
      ))}
    </section>
  );
}
