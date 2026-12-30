import { db } from "./identity";
import Evidence from "./evidence";
import { price } from "./dates";
import "./nearby.css";
import "./safety.css";
export default async function Disputes({
  owner,
  admin,
}: {
  owner: string;
  admin: boolean;
}) {
  const { rows } = await db.query(
    `SELECT d.*,h.name,b.owner,b.id AS stay FROM "Dispute" d JOIN "Booking" b ON b.id=d.booking JOIN "Vendor" v ON v.id=d.vendor JOIN "Hotel" h ON h.id=v.hotel JOIN "User" u ON u.id=v.owner WHERE $1 OR b.owner=$2 OR (v.owner=$2 AND u.duty='VENDOR' AND u.status='ACTIVE') ORDER BY d.created DESC`,
    [admin, owner],
  );
  return (
    <section className="near safety-brief">
      <h2>Booking disputes</h2>
      <p>
        Local arbitration only. Open a case from a checked-in or completed stay
        with a reviewed vendor. No money moves.
      </p>
      {!rows.length && <p>No disputes to show.</p>}
      {rows.map((d) => (
        <article key={d.id}>
          <h3>
            {d.name} · {d.resolved ? "Resolved" : "In review"}
          </h3>
          <small>{d.stay}</small>
          <p>{d.reason}</p>
          <p>
            {d.policy} · {price(d.amount)}
          </p>
          <Evidence
            kind="dispute"
            id={d.id}
            closed={!!d.resolved}
            admin={admin}
            owner={owner}
          />
          {d.resolved ? (
            <p>
              {d.decision} · Refund {price(d.refund)} · Vendor {price(d.payout)}
            </p>
          ) : (
            admin && (
              <form method="post" action="/actions">
                <input type="hidden" name="section" value="Disputes" />
                <input type="hidden" name="id" value={d.id} />
                <label>
                  Guest refund in INR
                  <input
                    type="number"
                    required
                    name="refund"
                    min="0"
                    max={d.amount}
                  />
                </label>
                <label>
                  Decision
                  <input name="decision" required maxLength={500} />
                </label>
                <button name="action" value="resolveDispute">
                  Record final split
                </button>
              </form>
            )
          )}
        </article>
      ))}
    </section>
  );
}
