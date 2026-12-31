import SolanaPanel from "./solana-panel";
import Evidence from "./evidence";
import { db } from "./identity";
import { Delivery, Updates, ReportForm } from "./incident-controls";
import "./nearby.css";
import "./safety.css";
export default async function Incidents({
  admin,
  owner,
  contacts,
  operator,
}: {
  admin: boolean;
  owner: string;
  contacts: { name: string; phone: string }[];
  operator: boolean;
}) {
  const { rows } = await db.query(
    `SELECT i.* FROM "Incident" i WHERE $1::boolean OR owner=$2 OR (operator=$2 AND resolved IS NULL AND EXISTS(SELECT 1 FROM "User" WHERE id=$2 AND duty='OPERATOR' AND status='ACTIVE')) ORDER BY resolved NULLS FIRST, escalated DESC NULLS LAST,created DESC`,
    [admin, owner],
  );
  const staff = admin
    ? (
        await db.query(
          `SELECT id,name FROM "User" WHERE status='ACTIVE' AND duty='OPERATOR'`,
        )
      ).rows
    : [];
  const open = rows.filter((r) => !r.resolved);
  return (
    <section className="near safety-brief">
      <h2>Voyara help desk</h2>
      <p className="urgent">
        Local workflow only. This does not notify emergency services or
        guarantee a response. For immediate danger contact local emergency
        services directly.
      </p>
      {contacts.map((c) => (
        <p key={c.phone + c.name}>
          <a href={"tel:" + c.phone.replace(/[^+0-9]/g, "")}>Call {c.name}</a>
        </p>
      ))}
      {!admin && !open.some((r) => r.owner === owner) && <ReportForm />}
      <p>
        GPS is optional. One point is shared with administrators and the
        assigned operator until removed or resolved. Status refreshes every 10
        seconds while online and visible.
      </p>
      <Updates />
      {admin && (
        <p>
          {open.length} open · {open.filter((r) => r.escalated).length}{" "}
          escalated · {rows.length - open.length} resolved
        </p>
      )}
      {admin && (
        <a
          download="incident-counts.csv"
          href={
            "data:text/csv;charset=utf-8," +
            encodeURIComponent(
              "type,open,resolved\n" +
                ["Panic", "Zone", "Anomaly"]
                  .map((k) =>
                    [
                      k,
                      open.filter((r) => r.kind === k).length,
                      rows.filter((r) => r.kind === k && r.resolved).length,
                    ].join(","),
                  )
                  .join("\n"),
            )
          }
        >
          Export counts
        </a>
      )}
      {operator && <h3>Personal and assigned reports</h3>}
      {rows.map((r) => (
        <article key={r.id}>
          <small>
            {r.created.toISOString()} ·{" "}
            {r.owner === owner ? "My report" : "Desk report"}
          </small>
          <h3>
            {r.kind} ·{" "}
            {r.resolved
              ? "Resolved"
              : r.acknowledged
                ? "Operator acknowledged"
                : r.operator
                  ? "Assigned"
                  : "Queued"}
            {r.escalated && !r.resolved ? " · Escalated" : ""}
          </h3>
          {r.operator === owner && !r.delivered && !r.resolved && (
            <Delivery id={r.id} />
          )}
          {r.delivered && (
            <p>
              Delivered to local operator dashboard ·{" "}
              {r.delivered.toISOString()}
            </p>
          )}
          <p>{r.note}</p>
          <SolanaPanel kind="Help" id={r.id} />
          {r.location && <p>GPS · {r.location}</p>}
          <Evidence
            kind="incident"
            owner={owner}
            admin={admin || r.owner !== owner}
            closed={!!r.resolved}
            id={r.id}
          />
          {!r.resolved && (
            <form method="post" action="/actions">
              <input type="hidden" name="section" value="Help" />
              <input type="hidden" name="id" value={r.id} />
              {admin ? (
                staff.some((u) => u.id !== r.owner) ? (
                  <>
                    <label>
                      Operator
                      <select name="operator" defaultValue={r.operator ?? ""}>
                        <option value="" disabled>
                          Select operator
                        </option>
                        {staff
                          .filter((u) => u.id !== r.owner)
                          .map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name} · {u.id.slice(0, 6)}
                            </option>
                          ))}
                      </select>
                    </label>
                    <button name="action" value="dispatch">
                      Assign operator
                    </button>
                  </>
                ) : (
                  <p>No eligible operator. Assign a duty in Travellers.</p>
                )
              ) : r.owner === owner ? (
                <>
                  {r.location && (
                    <button name="action" value="clearLocation">
                      Remove location
                    </button>
                  )}
                  {!r.escalated && (
                    <button name="action" value="escalate">
                      Escalate
                    </button>
                  )}
                </>
              ) : (
                <button
                  name="action"
                  value={r.acknowledged ? "resolve" : "acknowledge"}
                >
                  {r.acknowledged ? "Resolve" : "Acknowledge"}
                </button>
              )}
            </form>
          )}
        </article>
      ))}
    </section>
  );
}
