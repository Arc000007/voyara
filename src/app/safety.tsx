import { db } from "./identity";
import { cities, sectors, categories } from "./cities";
import Reports from "./reports";
import "./nearby.css";
import "./safety.css";
export default async function Safety({ admin }: { admin: boolean }) {
  const rows = await db.query(
    `SELECT now() AS checked,id,city,sector,category,headline,source,critical,reported FROM "Advisory" WHERE withdrawn IS NULL AND reported BETWEEN now()-interval '30 days' AND now() ORDER BY reported DESC`,
  );
  return (
    <section className="near safety-brief">
      {admin && (
        <details>
          <summary>Publish a report</summary>
          <form method="post" action="/actions">
            <input type="hidden" name="action" value="publishAdvisory" />
            <input type="hidden" name="section" value="Safety" />
            {Object.entries({
              city: Object.keys(cities),
              sector: sectors,
              category: categories,
            }).map(([name, options]) => (
              <label key={name}>
                {name}
                <select name={name}>
                  {options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              Reported at (UTC)
              <input required type="datetime-local" name="reported" />
            </label>
            <label>
              Public headline
              <input required maxLength={160} name="headline" />
            </label>
            <label>
              HTTPS source
              <input required type="url" name="source" maxLength={1000} />
            </label>
            <label>
              Critical alert
              <input type="checkbox" name="critical" value="yes" />
            </label>
            <label>
              Source and classification reviewed, no personal details
              <input required type="checkbox" name="reviewed" value="yes" />
            </label>
            <button>Publish report</button>
          </form>
        </details>
      )}
      <Reports
        admin={admin}
        rows={rows.rows.map((r) => ({ ...r, reported: r.reported.getTime() }))}
        snapshot={rows.rows[0]?.checked.getTime() ?? 0}
      />
    </section>
  );
}
