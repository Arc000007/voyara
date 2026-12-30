import { db } from "./identity";
import { today, price } from "./dates";
import { places } from "./places";
import "./nearby.css";
import "./safety.css";
export default async function Market({
  owner,
  admin,
  sort = "price",
}: {
  owner: string;
  admin: boolean;
  sort?: string;
}) {
  const wallet = (
    await db.query('SELECT * FROM "MarketWallet" WHERE owner=$1', [owner])
  ).rows[0];
  const stats = (
    await db.query(`WITH sales AS (
    SELECT city,count(*) sales,sum(price) volume,sum(fee) fees FROM "MarketSale"
    WHERE created>=now()-interval '30 days' GROUP BY city
  ), deposits AS (
    SELECT key AS city,sum(value::int) AS liquidity FROM "MarketWallet",jsonb_each_text(positions)
    GROUP BY key
  ) SELECT city,coalesce(sales.sales,0) AS trades,coalesce(volume,0) AS volume,coalesce(fees,0) AS fees,
    coalesce(liquidity,0) AS liquidity FROM sales FULL JOIN deposits USING(city)
    ORDER BY volume DESC,liquidity DESC,city`)
  ).rows;
  const latest = (
    await db.query(
      `SELECT amount,receipt,c.created,refunded FROM "SandboxCharge" c
  JOIN "Booking" b ON b.id=c.booking WHERE b.owner=$1 ORDER BY c.created DESC LIMIT 10`,
      [owner],
    )
  ).rows;
  const isFavorite = (city: string) =>
    Boolean(wallet?.favorites.includes(city));
  const stays = admin
    ? []
    : (
        await db.query(
          `SELECT b.id,b.arrival::text,b.departure::text,b.owner=$1 AS mine,h.name,h.destination,b.guests,(b.departure-b.arrival)*b.rate AS total,t.token,t.price,t.offer,s.receipt,s.refunded FROM "Booking" b JOIN "Room" r ON b.room=r.id JOIN "Hotel" h ON r.hotel=h.id LEFT JOIN "MarketTicket" t ON t.booking=b.id LEFT JOIN "SandboxCharge" s ON s.booking=b.id WHERE b.status='Confirmed' AND b.arrival>$2 AND b.confirmation IS NOT NULL AND (b.owner=$1 OR (t.offer IS NOT NULL AND r.active AND h.published AND h.website IS NULL
 AND EXISTS(SELECT 1 FROM "User" u WHERE u.id=b.owner AND u.status='ACTIVE')
 AND NOT EXISTS(SELECT 1 FROM "Dispute" d WHERE d.booking=b.id AND d.resolved IS NULL))) ORDER BY mine DESC,t.price,b.arrival`,
          [owner, today()],
        )
      ).rows;
  stays.sort(
    (a, b) =>
      Number(b.mine) - Number(a.mine) ||
      (sort === "arrival"
        ? a.arrival.localeCompare(b.arrival)
        : sort === "favorite"
          ? Number(isFavorite(b.destination)) -
            Number(isFavorite(a.destination))
          : sort === "highest"
            ? b.price - a.price
            : 0) ||
      a.price - b.price ||
      a.arrival.localeCompare(b.arrival),
  );
  const history = admin
    ? []
    : (
        await db.query(
          `SELECT m.*,b.owner IS NOT DISTINCT FROM $1 AS buyer FROM "MarketSale" m LEFT JOIN "Booking" b ON m.bought=b.id LEFT JOIN "Booking" a ON m.sold=a.id WHERE b.owner=$1 OR a.owner=$1 ORDER BY m.created DESC`,
          [owner],
        )
      ).rows;
  return (
    <section className="near safety-brief">
      <h2>Test exchange</h2>
      <p>
        Simulated TRAVEL credits and checkout only. No cash value, payment
        details or real transfers. Sales cost 1% rounded down.
      </p>
      {!admin && (
        <>
          <form action="/api/market" method="post">
            {wallet ? (
              <strong>{wallet.balance} TRAVEL available</strong>
            ) : (
              <button name="action" value="claim">
                Claim test credits
              </button>
            )}
          </form>
          {history.length > 0 && (
            <p role="status">
              Latest transfer · {history[0].buyer ? "Bought" : "Sold"} in{" "}
              {history[0].city} · {history[0].price} TRAVEL
            </p>
          )}
          <h3>Future stays and listings</h3>
          <p>
            Offers expire at the start of arrival day in India. A purchase
            transfers the reservation. The guest still owes the displayed INR
            stay price at the property.
          </p>
          <form method="get">
            <input type="hidden" name="section" value="Market" />
            <label>
              Sort offers
              <select name="q" defaultValue={sort}>
                <option value="price">Lowest price</option>
                <option value="highest">Highest price</option>
                <option value="arrival">Soonest arrival</option>
                <option value="favorite">Favorites first</option>
              </select>
            </label>
            <button>Apply order</button>
          </form>
          {!stays.length && <p>No eligible future stays or offers.</p>}
          {stays.map((b) => (
            <article key={b.id}>
              <small>
                {b.mine ? "Your stay" : "Ticket offer"} · {b.destination}{" "}
                {isFavorite(b.destination) ? "★" : ""}
              </small>
              <h3>{b.name}</h3>
              {b.token && <p>Ticket · {b.token}</p>}
              <p>
                {b.arrival} → {b.departure} · {b.guests} guests ·{" "}
                {price(b.total)}
              </p>
              {b.mine && b.receipt && (
                <p>
                  {b.refunded ? "Refunded" : "Simulated approval"} · {b.receipt}
                </p>
              )}
              {b.mine && !b.offer && !b.receipt && (
                <form action="/api/market" method="post">
                  <input type="hidden" name="booking" value={b.id} />
                  <input type="hidden" name="arrival" value={b.arrival} />
                  <input type="hidden" name="guests" value={b.guests} />
                  <input type="hidden" name="departure" value={b.departure} />
                  <input type="hidden" name="amount" value={b.total} />
                  <label>
                    Sandbox outcome
                    <select name="outcome">
                      <option value="approve">Approve</option>
                      <option value="decline">Decline</option>
                    </select>
                  </label>
                  <button name="action" value="checkout">
                    Test checkout
                  </button>
                </form>
              )}
              <form action="/api/market" method="post">
                <input type="hidden" name="booking" value={b.id} />
                {!b.mine ? (
                  <>
                    <input type="hidden" name="offer" value={b.offer} />
                    <input type="hidden" name="amount" value={b.price} />
                    <button name="action" value="buy">
                      Buy for {b.price} TRAVEL
                    </button>
                  </>
                ) : b.receipt && !b.refunded ? (
                  <button name="action" value="refund">
                    Refund simulation
                  </button>
                ) : !b.token ? (
                  <button name="action" value="convert">
                    Create ticket
                  </button>
                ) : b.offer ? (
                  <button name="action" value="withdraw">
                    Withdraw listing · {b.price}
                  </button>
                ) : (
                  <>
                    <label>
                      Listing price
                      <input
                        name="amount"
                        type="number"
                        min={1}
                        max={10000}
                        required
                      />
                    </label>
                    <button name="action" value="list">
                      List ticket
                    </button>
                  </>
                )}
              </form>
            </article>
          ))}
          {wallet && (
            <details>
              <summary>Test liquidity · No yield</summary>
              <p>
                Deposits move test credits out of the available balance until
                removed. Favorites appear first in this list.
              </p>
              {[...places]
                .sort(
                  ([x], [y]) => Number(isFavorite(y)) - Number(isFavorite(x)),
                )
                .map(([city]) => (
                  <form key={city} method="post" action="/api/market">
                    <input type="hidden" name="city" value={city} />
                    <button name="action" value="favorite">
                      {wallet.favorites.includes(city) ? "★" : "☆"} {city}
                    </button>
                    <label>
                      {wallet.positions[city] ?? 0} deposited
                      <input type="number" name="amount" min={1} max={10000} />
                    </label>
                    <button name="action" value="deposit">
                      Deposit
                    </button>
                    <button name="action" value="remove">
                      Remove
                    </button>
                  </form>
                ))}
            </details>
          )}
          {!!latest.length && (
            <details>
              <summary>Checkout receipts</summary>
              {latest.map((r) => (
                <p key={r.receipt}>
                  {r.refunded ? "Refunded" : "Simulated approval"} ·{" "}
                  {price(r.amount)} · {r.receipt} · {r.created.toISOString()}
                </p>
              ))}
            </details>
          )}
          {!!history.length && <h3>My ownership history</h3>}
          {history.map((h) => (
            <p key={h.id}>
              {h.buyer ? "Bought" : "Sold"} · {h.city} · {h.price} TRAVEL ·{" "}
              {h.created.toISOString()}
              <br />
              Ticket {h.token} ·{" "}
              {h.buyer
                ? "Debit " + h.price
                : "Credit " + (h.price - h.fee) + " after " + h.fee + " fee"}
            </p>
          ))}
        </>
      )}
      <h3>Pool leaderboard</h3>
      <p>
        Ranked by test exchange volume over the last 30 days. Liquidity is the
        current deposit total. Illustrative fee APR annualizes 30-day fees
        against current liquidity. No fees are paid to depositors.
      </p>
      {!stats.length && <p>No pool activity yet.</p>}
      {stats.map((s, index) => (
        <article key={s.city}>
          <strong>
            {index + 1}. {s.city} · {s.volume} TRAVEL volume
          </strong>
          <p>
            {s.trades} sales · {s.fees} fees · {s.liquidity} deposited ·
            Illustrative APR{" "}
            {Number(s.liquidity)
              ? (
                  (100 * Number(s.fees) * 365) /
                  (30 * Number(s.liquidity))
                ).toFixed(2) + "%"
              : "unavailable"}
          </p>
        </article>
      ))}
    </section>
  );
}
