import SolanaPanel from "./solana-panel";
import Evidence from "./evidence";
import { db } from "./identity";
import { categories, priorities, digest } from "./complaint";
import "./nearby.css";
import "./safety.css";
import "./complaints.css";
function fields(id = "") {
  return (
    <>
      <input type="hidden" name="section" value="Complaints" />
      <input type="hidden" name="id" value={id} />
    </>
  );
}
export default async function Complaints({
  owner,
  admin,
}: {
  owner: string;
  admin: boolean;
}) {
  const { rows } = await db.query(
    `SELECT * FROM "Complaint" WHERE $1::boolean OR owner=$2 OR (officer=$2 AND EXISTS(SELECT 1 FROM "User" WHERE id=$2 AND duty='OFFICER' AND status='ACTIVE')) ORDER BY created DESC`,
    [admin, owner],
  );
  const staff = admin
    ? (
        await db.query(
          `SELECT id,name FROM "User" WHERE duty='OFFICER' AND status='ACTIVE'`,
        )
      ).rows
    : [];
  return (
    <section className="near safety-brief registry">
      <h2>Complaint registry</h2>
      <p>
        Local e-FIR practice workflow only. No police report is filed. The
        blockchain receipt covers the original submission only. The local chain
        resets when its issuer restarts.
      </p>
      {!admin && (
        <details open={!rows.length}>
          <summary>New complaint</summary>
          <form action="/actions" method="post">
            {fields()}
            <label>
              Category
              <select name="category">
                {categories.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label>
              Priority
              <select name="priority" defaultValue="Normal">
                {priorities.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label>
              Location
              <input required name="location" maxLength={200} />
            </label>
            <label>
              Contact
              <input required name="contact" maxLength={150} />
            </label>
            <label className="wide">
              Description
              <textarea required name="description" maxLength={3000} />
            </label>
            <label className="wide">
              Evidence notes or reference (optional)
              <textarea name="evidence" maxLength={1000} />
            </label>
            <button name="action" value="caseFile">
              Submit local complaint
            </button>
          </form>
        </details>
      )}
      {!rows.length && <p>No complaints yet.</p>}
      {rows.map((c) => {
        const mine = c.owner === owner,
          terminal = ["Rejected", "Closed"].includes(c.state);
        return (
          <article key={c.id}>
            <small>
              {c.category} · {c.priority} · {c.created.toISOString()}
            </small>
            <h3>
              {mine ? "My complaint" : "Case"} · {c.state}
            </h3>
            <p>Reference · {c.id}</p>
            <p>{c.description}</p>
            <SolanaPanel kind="Complaints" id={c.id} />
            <p>
              {c.location} · {c.contact}
            </p>
            {c.evidence && <p>Evidence · {c.evidence}</p>}
            <details>
              <summary>
                {c.receipt ? "Local blockchain receipt" : "Receipt pending"}
              </summary>
              <p>Submission fingerprint · {digest(c)}</p>
              {c.receipt && <p>Transaction · {c.receipt}</p>}
              {(c.receipt || mine) && (
                <form method="post" action="/actions">
                  {fields(c.id)}
                  <button
                    name="action"
                    value={c.receipt ? "caseVerify" : "caseRetry"}
                  >
                    {c.receipt ? "Verify receipt" : "Retry anchor"}
                  </button>
                </form>
              )}
            </details>
            {c.history.map(
              (
                h: { at: string; role: string; event: string; note: string },
                i: number,
              ) => (
                <p key={i}>
                  <small>
                    {h.at} · {h.role}
                  </small>
                  <br />
                  {h.event} · {h.note}
                </p>
              ),
            )}
            <Evidence
              kind="complaint"
              owner={owner}
              admin={admin || !mine}
              closed={terminal}
              id={c.id}
            />
            {!terminal && (
              <form method="post" action="/actions">
                {fields(c.id)}
                {admin ? (
                  <>
                    <label>
                      Assigned officer
                      <select
                        name="officer"
                        required
                        defaultValue={c.officer ?? ""}
                      >
                        <option disabled value="">
                          Choose officer
                        </option>
                        {staff
                          .filter((u) => u.id !== c.owner)
                          .map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name} · {u.id.slice(0, 6)}
                            </option>
                          ))}
                      </select>
                    </label>
                    <button name="action" value="caseAssign">
                      Assign officer
                    </button>
                  </>
                ) : (
                  <>
                    <label>
                      Comment or decision reason
                      <input name="note" maxLength={1000} />
                    </label>
                    <button name="action" value="caseComment">
                      Comment
                    </button>
                    {!mine && c.state === "Assigned" && (
                      <>
                        <button name="action" value="caseAccept">
                          Accept
                        </button>
                        <button name="action" value="caseReject">
                          Reject with reason
                        </button>
                      </>
                    )}
                    {c.state === "Accepted" && (
                      <button name="action" value="caseEscalate">
                        Escalate
                      </button>
                    )}
                    {!mine && ["Accepted", "Escalated"].includes(c.state) && (
                      <button name="action" value="caseClose">
                        Close with reason
                      </button>
                    )}
                  </>
                )}
              </form>
            )}
          </article>
        );
      })}
    </section>
  );
}
