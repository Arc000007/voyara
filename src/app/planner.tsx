import Photo from "./planner-photo";
import { db } from "./identity";
import Plan from "./planner-editor";
import { Assistant } from "./planner-language";
import "./nearby.css";
import "./planner.css";
export default async function Planner({ owner }: { owner: string }) {
  const trips = (
    await db.query(
      `SELECT id,destination,start::text,finish::text,itinerary,revision FROM "Trip" WHERE owner=$1 ORDER BY start`,
      [owner],
    )
  ).rows;
  const reports = (
    await db.query(
      `SELECT city,sector,category,source,headline,critical,reported FROM "Advisory" WHERE withdrawn IS NULL AND reported BETWEEN now()-interval '24 hours' AND now() AND source LIKE 'https://%' ORDER BY critical DESC,reported DESC`,
    )
  ).rows;
  const incidents = (
    await db.query(
      `SELECT kind,created,note,resolved,acknowledged,delivered,escalated FROM "Incident" WHERE owner=$1 ORDER BY created DESC LIMIT 5`,
      [owner],
    )
  ).rows;
  return (
    <section className="near planner">
      <h2>Day by day</h2>
      <p>
        Plan in local time. Activity costs are your own estimates in INR.{" "}
        <a href="?section=Trips">Manage trips</a>
      </p>
      {!trips.length && <p>Create a trip to start planning.</p>}
      {trips.map((t) => (
        <Plan
          key={t.id}
          trip={t}
          reports={reports
            .filter(
              (r) =>
                r.city.toLowerCase() === t.destination.trim().toLowerCase(),
            )
            .slice(0, 6)
            .map((r) => ({ ...r, reported: r.reported.toISOString() }))}
        />
      ))}
      <h2>Private incident notes</h2>
      <p>
        Your five latest reports. <a href="?section=Help">Open the help desk</a>
      </p>
      {incidents.map((i, index) => (
        <details key={index}>
          <summary>
            {i.kind} · {i.created.toISOString().slice(0, 10)} ·{" "}
            {i.resolved
              ? "Resolved"
              : i.escalated
                ? "Escalated"
                : i.acknowledged
                  ? "Acknowledged"
                  : "Pending"}
          </summary>
          <ol aria-label="Incident history">
            {Object.entries({
              Reported: i.created,
              Escalated: i.escalated,
              "Delivered to local desk": i.delivered,
              "Operator acknowledged": i.acknowledged,
              Resolved: i.resolved,
            } as Record<string, Date | null>)
              .filter(([, time]) => time)
              .sort((a, b) => a[1]!.getTime() - b[1]!.getTime())
              .map(([event, time]) => (
                <li key={event}>
                  {event} · {time!.toISOString().slice(0, 16).replace("T", " ")}{" "}
                  UTC
                </li>
              ))}
          </ol>
          <label>
            Editable complaint draft
            <textarea
              rows={4}
              defaultValue={
                "I reported a " +
                i.kind.toLowerCase() +
                " incident on " +
                i.created.toISOString() +
                ". " +
                i.note +
                " Please review my report."
              }
            />
          </label>
          <p>
            Copy only what you wish to share. Editing this draft does not submit
            it. <a href="?section=Complaints">Complaint registry</a>
          </p>
        </details>
      ))}
      <Photo />
      <Assistant />
    </section>
  );
}
