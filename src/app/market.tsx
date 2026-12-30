import { db } from "./identity";
import { today, price } from "./dates";
import { places } from "./places";
import "./nearby.css";
import "./safety.css";
export default async function Market({
  owner,
  admin,
}: {
  owner: string;
  admin: boolean;
}) {
  const wallet = (
    await db.query('SELECT * FROM "MarketWallet" WHERE owner=$1', [owner])
  ).rows[0];
  const stats = (
    await db.query(
      'SELECT city,count(*) sales,sum(price) volume,sum(fee) fees FROM "MarketSale" GROUP BY city ORDER BY volume DESC',
    )
  ).rows;
  const stays = admin
    ? []
    : (
        await db.query(
          `SELECT b.id,b.arrival::text,b.departure::text,b.owner=$1 AS mine,h.name,b.guests,(b.departure-b.arrival)*b.rate AS total,t.token,t.price,t.offer,s.receipt,s.refunded FROM "Booking" b JOIN "Room" r ON b.room=r.id JOIN "Hotel" h ON r.hotel=h.id LEFT JOIN "MarketTicket" t ON t.booking=b.id LEFT JOIN "SandboxCharge" s ON s.booking=b.id WHERE b.status='Confirmed' AND b.arrival>$2 AND b.confirmation IS NOT NULL AND (b.owner=$1 OR (t.offer IS NOT NULL AND r.active AND h.published)) ORDER BY mine DESC,t.price,b.arrival`,
          [owner, today()],
        )
      ).rows;
  const history = admin
    ? []
    : (
        await db.query(
          `SELECT m.*,b.owner=$1 AS buyer FROM "MarketSale" m LEFT JOIN "Booking" b ON m.bought=b.id LEFT JOIN "Booking" a ON m.sold=a.id WHERE b.owner=$1 OR a.owner=$1 ORDER BY m.created DESC`,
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
          <h3>Future stays and listings</h3>
          {!stays.length && <p>No eligible future stays or offers.</p>}
          {stays.map((b) => (
            <article key={b.id}>
              <h3>{b.name}</h3>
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
              {places.map(([city]) => (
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
          {history.map((h) => (
            <p key={h.id}>
              {h.buyer ? "Bought" : "Sold"} · {h.city} · {h.price} TRAVEL ·{" "}
              {h.created.toISOString()}
            </p>
          ))}
        </>
      )}
      <h3>Recorded sandbox volume</h3>
      {stats.map((s) => (
        <p key={s.city}>
          {s.city} · {s.sales} sales · {s.volume} TRAVEL · {s.fees} fees
        </p>
      ))}
    </section>
  );
}
