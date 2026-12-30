import { db } from "./identity";
import Review from "./advisory-review";
import { sourceHost } from "./advisory";
import Reports from "./reports";
import "./nearby.css";
import "./safety.css";
export default async function Safety({ admin }: { admin: boolean }) {
  const rows = await db.query(
    `SELECT now() AS checked,id,city,sector,category,headline,source,critical,reported,published FROM "Advisory" WHERE withdrawn IS NULL AND reported BETWEEN now()-interval '30 days' AND now() ORDER BY reported DESC`,
  );
  return (
    <section className="near safety-brief">
      {admin && <Review />}
      <Reports
        admin={admin}
        rows={rows.rows
          .filter((r) => sourceHost(r.source))
          .map(
            ({
              id,
              city,
              sector,
              category,
              headline,
              source,
              critical,
              reported,
              published,
            }) => ({
              id,
              city,
              sector,
              category,
              headline,
              source,
              critical,
              reported: reported.getTime(),
              published: published.toISOString(),
            }),
          )}
        snapshot={rows.rows[0]?.checked.getTime() ?? 0}
      />
    </section>
  );
}
