"use client";
import { History, type Month } from "./crime-history";
import { day, recent, freshFor, sourceHost } from "./advisory";
import { useState, useEffect, useRef } from "react";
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
  published: string;
};
export default function Reports({
  history,
  admin,
  rows,
  snapshot,
}: {
  history: Month[];
  admin: boolean;
  rows: Report[];
  snapshot: number;
}) {
  const pending = useRef(0);
  const [sector, pick] = useState("");
  const [city, C] = useState(""),
    [choice, P] = useState("Pune"),
    [days, D] = useState(1),
    [category, F] = useState("All"),
    [message, M] = useState(""),
    [now, T] = useState(snapshot);
  useEffect(() => {
    const started = performance.now();
    const tick = () => T(snapshot + performance.now() - started);
    const id = setInterval(tick, 30000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [snapshot]);
  function locate() {
    const request = ++pending.current;
    M("Locating…");
    function fail() {
      if (request !== pending.current) return;
      M("Location unavailable. Select a city manually.");
    }
    if (!navigator.geolocation) return fail();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (request !== pending.current) return;
        if (
          ![coords.latitude, coords.longitude, coords.accuracy].every(
            Number.isFinite,
          ) ||
          Math.abs(coords.latitude) > 90 ||
          Math.abs(coords.longitude) > 180 ||
          coords.accuracy < 0
        )
          return fail();
        const name = Object.keys(cities).find(
          (k) =>
            margin({ ...cities[k], radius: 15000, sides: 0 }, coords) >
            coords.accuracy,
        );
        if (!name) return fail();
        C("");
        P(name);
        M("Approximate match. Confirm your city.");
      },
      fail,
      { timeout: 8000 },
    );
  }

  const selected = rows.filter(
    (r) =>
      r.city === city && r.reported <= now && now - r.reported < days * day,
  );
  const visible = selected.filter(
    (r) =>
      (!sector || r.sector === sector) &&
      (category === "All" || r.category === category),
  );
  const current = snapshot > 0 && now - snapshot < freshFor;
  const urgent = selected.filter(
    (r) => current && r.critical && recent(r.reported, now),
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
          <select
            value={choice}
            onChange={(e) => {
              pending.current++;
              M("");
              C("");
              P(e.target.value);
            }}
          >
            {Object.keys(cities).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <button
          onClick={() => {
            pending.current++;
            pick("");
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
          {!current || !selected.some((r) => recent(r.reported, now)) ? (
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
          <p>
            Report snapshot ·{" "}
            {snapshot
              ? new Date(snapshot).toISOString().slice(0, 16) + " UTC"
              : "No sources"}{" "}
            · {new Set(selected.map((r) => sourceHost(r.source))).size} source
            domains
          </p>
          <h3>Crime reports by sector</h3>
          <p>
            {
              new Set(
                selected
                  .filter((r) => r.category === "Crime")
                  .map((r) => r.sector),
              ).size
            }{" "}
            of {sectors.length} sectors have reports. Counts alone cannot
            establish risk.
          </p>
          <p>
            North up · Counts of reviewed crime reports across the selected
            period. Shading shows 1, 2 or 3+ reports. A dash means no data.
            Choose a sector to filter source reports.
          </p>
          <div className="sectors">
            {sectors.map((k) => {
              const count = selected.filter(
                (r) => r.category === "Crime" && r.sector === k,
              ).length;
              return (
                <button
                  key={k}
                  data-level={Math.min(count, 3)}
                  aria-label={k + " · " + count + " crime reports"}
                  aria-pressed={sector === k}
                  onClick={() => pick(sector === k ? "" : k)}
                >
                  {k}
                  <strong>{count || "—"}</strong>
                </button>
              );
            })}
          </div>
          <h3>Source reports</h3>
          {sector && (
            <button onClick={() => pick("")}>Clear sector · {sector}</button>
          )}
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
                {sourceHost(r.source)} ↗
              </a>
              <p>Published in Voyara · {r.published.slice(0, 16)} UTC</p>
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
          <History
            admin={admin}
            months={history.filter((m) => m.city === city)}
          />
        </>
      )}
    </>
  );
}
