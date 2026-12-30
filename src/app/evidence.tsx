import { IncidentImage } from "./scene";
import { db } from "./identity";
export default async function Evidence({
  kind,
  id,
  closed,
  admin,
  owner,
}: {
  kind: "dispute" | "incident" | "complaint";
  id: string;
  closed: boolean;
  admin: boolean;
  owner: string;
}) {
  const { rows } = await db.query(
    'SELECT id,owner FROM "Evidence" WHERE ' +
      kind +
      "=$1 AND created>now()-interval '30 days' ORDER BY created",
    [id],
  );
  return (
    <details>
      <summary>Private evidence ({rows.length})</summary>
      <p>
        One image per contributor. Available for up to 30 days to participants
        and administrators. Use synthetic images only.
      </p>
      {rows.map((r, i) => (
        <p key={r.id}>
          <a href={"/api/evidence?id=" + r.id}>Download image {i + 1}</a>
        </p>
      ))}
      {!closed && !admin && !rows.some((r) => r.owner === owner) && (
        <form
          action="/api/evidence"
          encType="multipart/form-data"
          method="post"
        >
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="id" value={id} />
          {kind === "incident" ? (
            <IncidentImage />
          ) : (
            <label>
              JPEG or PNG up to 3 MB
              <input
                required
                name="image"
                type="file"
                accept="image/jpeg,image/png"
              />
            </label>
          )}
          <button>Attach private image</button>
        </form>
      )}
    </details>
  );
}
