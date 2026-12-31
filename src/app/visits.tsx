import SolanaPanel from "./solana-panel";
import { accessZones } from "./access";
import { db } from "./identity";
import { issuer, type Visit } from "./visit";
import VisitCard from "./visit-card";
export default async function Visits({ owner }: { owner: string }) {
  const { rows: trips } = await db.query(
    'SELECT id,destination,start::text FROM "Trip" WHERE owner=$1 AND finish>=CURRENT_DATE ORDER BY start',
    [owner],
  );
  const { rows: contacts } = await db.query(
    'SELECT id,name FROM "Contact" WHERE owner=$1 ORDER BY name',
    [owner],
  );
  const wallet = (
    await db.query(
      `SELECT address FROM "Wallet" WHERE owner=$1 AND network='EVM'`,
      [owner],
    )
  ).rows[0];
  const { rows } = await db.query<Visit>(
    'SELECT * FROM "Passport" WHERE owner=$1 ORDER BY created DESC',
    [owner],
  );
  const sol = (
    await db.query(
      `SELECT address FROM "Wallet" WHERE owner=$1 AND network='Solana'`,
      [owner],
    )
  ).rows[0];
  const online = await issuer("deployment");
  return (
    <div className="split">
      <section>
        <h2>Digital tourist passport</h2>
        {trips.map((t) => (
          <div key={t.id}>
            <b>
              {t.destination} · {t.start}
            </b>
            <SolanaPanel kind="Passport" id={t.id} wallet={sol?.address} />
          </div>
        ))}
        <h3>EVM passport</h3>
        <p>
          Local demonstration only. This pass is not a government ID. The QR
          contains a reference, not proof of identity.
        </p>
        {!online && (
          <p role="status">
            Local issuer offline. Receipts cannot be verified.
          </p>
        )}
        {!trips.length && (
          <p>
            <a href="?section=Trips">Plan a visit →</a>
          </p>
        )}
        {!contacts.length && (
          <p>
            <a href="?section=Contacts">Add a trusted contact →</a>
          </p>
        )}
        {!wallet && (
          <p>
            <a href="?section=Account">Link a test EVM wallet →</a>
          </p>
        )}
        {online && trips.length > 0 && contacts.length > 0 && wallet && (
          <form method="post" action="/api/passport">
            <label>
              Visit
              <select name="trip">
                {trips.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.destination} · {t.start}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Trusted contact
              <select name="contact">
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <p>
              Only a random reference, wallet address and validity dates go on
              the local chain. Extend the trip end date before renewing.
            </p>
            <button name="action" value="issue">
              Issue or renew
            </button>
          </form>
        )}
        <a href="?section=Passport">Refresh status ↗</a>
      </section>
      <div>
        {!rows.length && (
          <section>
            <h2>Your passes</h2>
            <p>Confirmed visits will appear here.</p>
          </section>
        )}
        {await Promise.all(
          rows.map(async (visit) => {
            const proof =
              online?.address === visit.contract
                ? await issuer("inspect", visit)
                : null;
            const grants = await Promise.all(
              accessZones.map(async (n) => {
                const grant =
                  proof?.status === "active"
                    ? await issuer("zoneInfo", visit, undefined, n)
                    : null;
                return (
                  "Zone " +
                  n +
                  " · " +
                  (grant?.revoked
                    ? "Revoked"
                    : grant?.remaining
                      ? Math.ceil(grant.remaining / 60) + " min remaining"
                      : "No confirmed pass")
                );
              }),
            );
            return (
              <VisitCard
                zone={grants}
                key={visit.ref}
                visit={visit}
                status={proof?.status ?? "unverified"}
                block={proof?.block}
                contact={
                  contacts.find((c) => c.id === visit.contact)?.name ??
                  "Removed"
                }
              />
            );
          }),
        )}
      </div>
    </div>
  );
}
