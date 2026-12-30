"use client";
import { useEffect, useState } from "react";
import { recent, sourceHost, freshFor } from "./advisory";
import { places } from "./places";
type Activity = { activity: string; day: string; time: string; cost: number };
type Journey = {
  id: string;
  destination: string;
  start: string;
  finish: string;
  revision: number;
  itinerary: Activity[];
};
type Advisory = {
  headline: string;
  sector: string;
  category: string;
  source: string;
  reported: string;
  critical: boolean;
};
export default function Plan({
  trip,
  reports,
}: {
  trip: Journey;
  reports: Advisory[];
}) {
  const [items, set] = useState(trip.itinerary),
    [revision, version] = useState(trip.revision),
    [busy, B] = useState(false),
    [notice, N] = useState(""),
    [elapsed, E] = useState<number | null>(null);
  useEffect(() => {
    const start = performance.now();
    const tick = () =>
      E(performance.now() - start < freshFor ? Date.now() : Infinity);
    const timer = setInterval(tick, 30000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  const tip = places.find((p) => p[0] === trip.destination);
  const current = reports.filter(
    (r) =>
      sourceHost(r.source) &&
      (elapsed === null || recent(Date.parse(r.reported), elapsed)),
  );
  const domains = new Set(current.map((r) => sourceHost(r.source))).size;
  function update(rows: Activity[]) {
    set(rows);
    N("Unsaved changes");
  }
  function add(activity = "") {
    update([...items, { activity, day: trip.start, time: "09:00", cost: 0 }]);
  }
  return (
    <article>
      <h3>
        {trip.destination} · {trip.start} – {trip.finish}
      </h3>
      <strong>Local advisory brief</strong>
      {!current.length && (
        <p>
          Current conditions unknown. Refresh the page to check for recent
          reports.
        </p>
      )}
      {current.length > 0 && (
        <p role="status">
          {current.filter((r) => r.critical).length} critical · {domains} source{" "}
          {domains === 1 ? "domain" : "domains"} ·{" "}
          {Array.from(new Set(current.map((r) => r.sector))).join(", ")}
        </p>
      )}
      {current.map((r, i) => (
        <p key={i}>
          {r.critical && <strong>Critical · </strong>}
          {r.category} · {r.sector} · {r.headline}{" "}
          <a target="_blank" rel="noreferrer" href={r.source}>
            {sourceHost(r.source)} · {r.reported.slice(0, 16)} UTC
          </a>
        </p>
      ))}
      <p>
        This brief covers up to six reviewed reports from the previous 24 hours.
        Coverage may be incomplete.{" "}
        <a href="?section=Safety">Refresh in Safety</a>
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          B(true);
          const sorted = items
            .map((i) => ({ ...i, activity: i.activity.trim() }))
            .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time));
          try {
            const r = await fetch("/api/planner", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...trip,
                itinerary: undefined,
                revision,
                items: sorted,
              }),
            });
            if (!r.ok) {
              N(
                r.status === 409
                  ? "Trip changed. Reload before editing again."
                  : "Check activity names, dates and costs.",
              );
              return;
            }
            version((await r.json()).revision);
            set(sorted);
            N("Itinerary saved.");
          } catch {
            N("Could not confirm save. Reload to verify.");
          } finally {
            B(false);
          }
        }}
      >
        <fieldset disabled={busy}>
          {tip && (
            <details>
              <summary>Local idea · {tip[3]}</summary>
              <p>{tip[4]}</p>
              <button
                disabled={items.length >= 80}
                type="button"
                onClick={() => add(tip[3])}
              >
                Use this idea
              </button>
            </details>
          )}
          {items.map((item, i) => {
            const change = (v: Partial<Activity>) =>
              update(items.map((it, j) => (i === j ? { ...it, ...v } : it)));
            return (
              <div className="plan-row" key={i}>
                <label>
                  Activity
                  <input
                    required
                    maxLength={160}
                    value={item.activity}
                    onChange={(e) => change({ activity: e.target.value })}
                  />
                </label>
                <label>
                  Date
                  <input
                    required
                    type="date"
                    min={trip.start}
                    max={trip.finish}
                    value={item.day}
                    onChange={(e) => change({ day: e.target.value })}
                  />
                </label>
                <label>
                  Time
                  <input
                    required
                    type="time"
                    value={item.time}
                    onChange={(e) => change({ time: e.target.value })}
                  />
                </label>
                <label>
                  Cost ₹
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    value={item.cost}
                    onChange={(e) => change({ cost: Number(e.target.value) })}
                  />
                </label>
                <button
                  type="button"
                  aria-label={"Remove activity " + (i + 1)}
                  onClick={() => update(items.filter((_, j) => j !== i))}
                >
                  Remove
                </button>
              </div>
            );
          })}
          <p>
            Estimated total · ₹
            {items.reduce((sum, i) => sum + i.cost, 0).toLocaleString("en-IN")}
          </p>
          <button
            type="button"
            disabled={items.length >= 80}
            onClick={() => add()}
          >
            Add activity
          </button>{" "}
          <button>Save itinerary</button>
        </fieldset>
      </form>
      <p role="status">{notice}</p>
    </article>
  );
}
