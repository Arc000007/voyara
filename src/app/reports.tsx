"use client";
import { useState, useEffect } from "react";
import { cities, sectors, categories } from "./cities";
import { margin } from "./geofence";
type Report = {
  id: string;
  city: string;
  sector: string;
  category: string;
  headline: string;
  source: string;
  critical: boolean;
  reported: number;
};
export default function Reports({
  admin,
  rows,
  snapshot,
}: {
  admin: boolean;
  rows: Report[];
  snapshot: number;
}) {
  const [city, C] = useState(""),
    [choice, P] = useState("Pune"),
    [days, D] = useState(1),
    [category, F] = useState("All"),
    [message, M] = useState(""),
    [now, T] = useState(snapshot);
  useEffect(() => {
    const id = setInterval(() => T(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  function locate() {
    M("Locating…");
    function fail() {
      M("Location unavailable. Select a city manually.");
    }
    if (!navigator.geolocation) return fail();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const name = Object.keys(cities).find(
          (k) =>
            margin({ ...cities[k], radius: 15000, sides: 0 }, coords) >
            coords.accuracy,
        );
        if (!name) return fail();
        P(name);
        M("Approximate match. Confirm your city.");
      },
      fail,
      { timeout: 8000 },
    );
  }
  const day = 86400000;
  const selected = rows.filter(
    (r) => r.city === city && now - r.reported <= days * day,
  );
  const visible = selected.filter(
    (r) => category === "All" || r.category === category,
  );
  const current = now - snapshot < 300000;
  const urgent = selected.filter(
    (r) => current && r.critical && now - r.reported < day,
  );
  return (
    <>
      <h2>Local safety brief</h2>
      <p>
        Reviewed reports only. Coverage is incomplete. GPS matches supported
        city centres on this device within 15 km.
      </p>
      <div className="brief-tools">
        <button disabled={message === "Locating…"} onClick={locate}>
          Suggest from GPS
        </button>
        <label>
          City
          <select value={choice} onChange={(e) => P(e.target.value)}>
            {Object.keys(cities).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <button
          onClick={() => {
            C(choice);
            M("");
            F("All");
          }}
        >
          Confirm city
        </button>
      </div>
      <p role="status">{message}</p>
      {city && (
        <>
          <h2>{city}</h2>
          <div className="brief-tools">
            <label>
              Period
              <select value={days} onChange={(e) => D(+e.target.value)}>
                {[1, 7, 30].map((d) => (
                  <option key={d} value={d}>
                    {d === 1 ? "24 hours" : d + " days"}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Topic
              <select value={category} onChange={(e) => F(e.target.value)}>
                {["All", ...categories].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <button onClick={() => location.reload()}>Refresh reports</button>
          </div>
          {!current || !selected.some((r) => now - r.reported < day) ? (
            <p role="status">
              Current conditions unknown. Refresh or check local sources.
            </p>
          ) : (
            <p>
              Latest report ·{" "}
              {new Date(selected[0].reported).toISOString().slice(0, 16)} UTC
            </p>
          )}
          {urgent.map((r) => (
            <p className="urgent" key={r.id}>
              <strong>Critical · {r.headline}</strong> ·{" "}
              <a href={r.source} target="_blank" rel="noreferrer">
                Source
              </a>
            </p>
          ))}
          <h3>Crime reports by sector</h3>
          <p>
            North up · Counts of reviewed crime reports across the selected
            period. Shading shows 1, 2 or 3+ reports. A dash means no data.
          </p>
          <div className="sectors">
            {sectors.map((k) => {
              const count = selected.filter(
                (r) => r.category === "Crime" && r.sector === k,
              ).length;
              return (
                <div key={k} data-level={Math.min(count, 3)}>
                  {k}
                  <strong>{count || "—"}</strong>
                </div>
              );
            })}
          </div>
          <h3>Source reports</h3>
          {!visible.length && <p>No matching reports. Risk unknown.</p>}
          {visible.map((r) => (
            <article key={r.id}>
              <small>
                {r.category} · {r.sector} ·{" "}
                {new Date(r.reported).toISOString().slice(0, 16)} UTC{" "}
                {now - r.reported >= day ? "· Historical" : ""}
              </small>
              <h3>{r.headline}</h3>
              <a href={r.source} target="_blank" rel="noreferrer">
                {new URL(r.source).hostname} ↗
              </a>
              {admin && (
                <form action="/actions" method="post">
                  <input type="hidden" name="section" value="Safety" />
                  <input type="hidden" name="id" value={r.id} />
                  <button name="action" value="withdrawAdvisory">
                    Withdraw report
                  </button>
                </form>
              )}
            </article>
          ))}
        </>
      )}
    </>
  );
}
