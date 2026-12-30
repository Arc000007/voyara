import Feed from "./alert-feed";
import { db } from "./identity";
import "./nearby.css";
import "./safety.css";
export default async function Alerts({ admin }: { admin: boolean }) {
  const counts = admin
    ? (
        await db.query(
          `SELECT (SELECT count(*) FROM "Incident" WHERE resolved IS NULL) incidents,(SELECT count(*) FROM "Dispute" WHERE resolved IS NULL) disputes,(SELECT count(*) FROM "Ticket" WHERE reply IS NULL) tickets,(SELECT count(*) FROM "Complaint" WHERE state NOT IN ('Closed','Rejected')) complaints`,
        )
      ).rows[0]
    : null;
  return (
    <section className="near safety-brief">
      {counts && (
        <>
          <h2>Open work</h2>
          <p>
            {counts.incidents} incidents · {counts.disputes} disputes ·{" "}
            {counts.tickets} support requests · {counts.complaints} complaints
          </p>
        </>
      )}
      <h2>Recent updates</h2>
      <p>
        Seven days of in-app updates and optional city advisories from the last
        24 hours. Marking an update read does not acknowledge an emergency.
      </p>
      <Feed />
    </section>
  );
}
