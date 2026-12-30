"use client";
import { useState } from "react";
import { cities, sectors } from "./cities";
import { sourceHost } from "./advisory";

export type Month = {
  id: string;
  city: string;
  period: string;
  published: string;
  source: string;
  license: string;
  counts: (number | null)[];
};
export function HistoryEntry() {
  return (
    <details>
      <summary>Add historical sector counts</summary>
      <p>
        Enter a completed month from a licensed, aggregated public dataset.
        Leave missing or suppressed cells blank. Zero means a measured zero.
        Keep personal details out of this form.
      </p>
      <form action="/actions" method="post">
        <input type="hidden" name="section" value="Safety" />
        <input type="hidden" name="action" value="addMonth" />
        <label>
          Reporting area
          <select name="city" required>
            {Object.keys(cities).map((city) => (
              <option key={city}>{city}</option>
            ))}
          </select>
        </label>
        <label>
          Reporting month
          <input type="month" name="period" required />
        </label>
        <label>
          Public dataset URL
          <input type="url" name="source" required maxLength={600} />
        </label>
        <label>
          Licence or reuse terms URL
          <input type="url" name="license" required maxLength={600} />
        </label>
        {sectors.map((s) => (
          <label key={s}>
            {s} count
            <input
              type="number"
              name={s}
              min="0"
              max="1000000"
              placeholder="Unknown"
            />
          </label>
        ))}
        <label>
          <input type="checkbox" name="reviewed" value="yes" required />I
          checked reuse rights, sector mapping and privacy restrictions
        </label>
        <button>Publish historical counts</button>
      </form>
    </details>
  );
}
export function History({
  months,
  admin,
}: {
  months: Month[];
  admin: boolean;
}) {
  const [selection, pick] = useState("");
  const row = months.find((m) => m.id === selection) ?? months[0];
  if (!row) return null;
  const known = row.counts.filter((n) => n !== null);
  const max = Math.max(1, ...known);
  return (
    <article>
      <h3>Historical crime counts</h3>
      <label>
        Reporting month
        <select value={row.id} onChange={(e) => pick(e.target.value)}>
          {months.map((m) => (
            <option key={m.id} value={m.id}>
              {m.period}
            </option>
          ))}
        </select>
      </label>
      <p>
        Published {row.published.slice(0, 10)} UTC ·{" "}
        {known.reduce((sum, n) => sum + n, 0)} reports in covered sectors
      </p>
      <p>
        {known.length} of 9 sectors covered · North up. Darker shading indicates
        more reports within this month. A dash means unavailable. Historical
        counts do not indicate current safety.
      </p>
      <p>
        Scale · Light, medium and dark represent thirds of the range from 0 to{" "}
        {Math.max(...known)}. Zero and missing entries are unshaded.
      </p>
      <div className="sectors history-grid">
        {row.counts.map((n, i) => (
          <div key={sectors[i]} data-level={n ? Math.ceil((3 * n) / max) : 0}>
            {sectors[i]}
            <strong>{n ?? "—"}</strong>
          </div>
        ))}
      </div>
      <p>
        <a target="_blank" rel="noreferrer" href={row.source}>
          Dataset · {sourceHost(row.source)}
        </a>
        {" · "}
        <a target="_blank" rel="noreferrer" href={row.license}>
          Reuse terms
        </a>
      </p>
      {admin && (
        <form method="post" action="/actions">
          <input type="hidden" name="section" value="Safety" />
          <input type="hidden" name="id" value={row.id} />
          <button name="action" value="removeMonth">
            Withdraw {row.period} counts
          </button>
        </form>
      )}
    </article>
  );
}
