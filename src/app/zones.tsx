"use client";
import { useEffect, useRef, useState } from "react";
import { observe, margin, expiry, stale, type VisitState } from "./geofence";
import "./nearby.css";
import "./zones.css";
import { cities } from "./cities";
type Alert = { id: number; title: string; until: number; ack: boolean };
export default function Zones() {
  const [lat, L] = useState("18.5204"),
    [lon, G] = useState("73.8567"),
    [radius, R] = useState(500),
    [sides, S] = useState(0),
    [priority, P] = useState("Notice");
  const [active, B] = useState(false),
    [status, M] = useState("Stopped"),
    [offline, O] = useState(false);
  const [alerts, A] = useState<Alert[]>([]),
    [preview, V] = useState("");
  const cancel = useRef<() => void>(() => {}),
    sequence = useRef(0);
  const zone = { latitude: +lat, longitude: +lon, radius, sides };
  useEffect(() => {
    function network() {
      O(!navigator.onLine);
    }
    network();
    window.addEventListener("offline", network);
    window.addEventListener("online", network);
    const timer = setInterval(() => {
      const now = Date.now();
      A((list) =>
        list.some((item) => item.until <= now)
          ? list.filter((item) => item.until > now)
          : list,
      );
    }, 1000);
    return () => {
      cancel.current();
      clearInterval(timer);
      window.removeEventListener("offline", network);
      window.removeEventListener("online", network);
    };
  }, []);
  function stop(reason: string) {
    cancel.current();
    B(false);
    M(reason);
  }
  function start() {
    cancel.current();
    A([]);
    V("");
    if (!navigator.geolocation) return stop("GPS unavailable");
    let live = true,
      watch: number | undefined,
      timer: number | undefined,
      state: VisitState = {},
      last = 0;
    cancel.current = () => {
      live = false;
      clearTimeout(timer);
      if (watch !== undefined) navigator.geolocation.clearWatch(watch);
    };
    B(true);
    M("Waiting for GPS");
    function arm() {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (live) stop("GPS timed out");
      }, stale);
    }
    arm();
    try {
      watch = navigator.geolocation.watchPosition(
        ({ coords, timestamp }) => {
          if (
            !live ||
            timestamp <= last ||
            Date.now() - timestamp >= stale ||
            timestamp > Date.now() + 1000
          )
            return;
          last = timestamp;
          arm();
          const next = observe(state, zone, coords, coords.accuracy, timestamp);
          state = next.state;
          M(next.label + " · ±" + Math.round(coords.accuracy) + " m");
          if (next.event) {
            const item = {
              id: ++sequence.current,
              title: priority + " · " + next.event,
              until: Date.now() + expiry,
              ack: false,
            };
            A((list) => [item, ...list].slice(0, 20));
          }
        },
        (error) => {
          if (live)
            stop(
              error.code === 1
                ? "Location permission denied"
                : "GPS unavailable",
            );
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 },
      );
    } catch {
      stop("GPS unavailable");
    }
  }
  return (
    <section className="near fence">
      <h2>Personal zone</h2>
      <p>
        Set a meeting point or boundary. GPS stays on this device while this
        page is open. Browsers may pause updates in the background. Personal
        reminders only. No emergency services are contacted.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start();
        }}
        onChange={() => V("")}
      >
        <label>
          City centre
          <select
            disabled={active}
            value={
              Object.keys(cities).find(
                (k) =>
                  String(cities[k].latitude) === lat &&
                  String(cities[k].longitude) === lon,
              ) ?? ""
            }
            onChange={(e) => {
              const c = cities[e.target.value];
              L(String(c.latitude));
              G(String(c.longitude));
            }}
          >
            <option disabled value="">
              Custom
            </option>
            {Object.keys(cities).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Latitude
          <input
            disabled={active}
            type="number"
            min="-90"
            max="90"
            step="any"
            required
            value={lat}
            onChange={(e) => L(e.target.value)}
          />
        </label>
        <label>
          Longitude
          <input
            disabled={active}
            type="number"
            min="-180"
            max="180"
            step="any"
            required
            value={lon}
            onChange={(e) => G(e.target.value)}
          />
        </label>
        <label>
          Boundary
          <select
            disabled={active}
            value={sides}
            onChange={(e) => S(+e.target.value)}
          >
            <option value="0">Circle</option>
            <option value="4">Square</option>
            <option value="6">Hexagon</option>
          </select>
        </label>
        <label>
          Centre to edge
          <select
            disabled={active}
            value={radius}
            onChange={(e) => R(+e.target.value)}
          >
            {[100, 250, 500, 1000, 2000].map((n) => (
              <option key={n} value={n}>
                {n} m
              </option>
            ))}
          </select>
        </label>
        <label>
          Alert priority
          <select
            disabled={active}
            value={priority}
            onChange={(e) => P(e.target.value)}
          >
            <option>Notice</option>
            <option>Warning</option>
            <option>Critical</option>
          </select>
        </label>
        {!active && <button>Start GPS monitoring</button>}
      </form>
      <div className="zone-state" role="status">
        <strong>{active ? "GPS watch on" : "Monitoring unavailable"}</strong> ·{" "}
        {status}
        {offline ? " · Offline, local only" : ""}
        {active && (
          <button type="button" onClick={() => stop("Stopped")}>
            Stop monitoring
          </button>
        )}
      </div>
      {!active && (
        <label>
          Manual check without GPS
          <select value={preview} onChange={(e) => V(e.target.value)}>
            <option value="">Choose a city centre</option>
            {Object.keys(cities).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      )}
      {preview && (
        <p>
          {lat && lon && Math.abs(+lat) <= 90 && Math.abs(+lon) <= 180
            ? preview +
              " centre · " +
              (margin(zone, cities[preview]) >= 0 ? "Inside" : "Outside")
            : "Enter valid coordinates"}{" "}
          · Preview only
        </p>
      )}
      <h3>Recent alerts</h3>
      <p>Alerts expire after five minutes. Starting a new watch clears them.</p>
      <ul aria-live="polite">
        {alerts.map((item) => (
          <li key={item.id}>
            <strong>{item.title}</strong>
            <details>
              <summary>Report to local desk</summary>
              <form method="post" action="/actions">
                <input type="hidden" name="action" value="reportIncident" />
                <input type="hidden" name="section" value="Help" />
                <input type="hidden" name="kind" value="Zone" />
                <input type="hidden" name="note" value={item.title} />
                <p>
                  Send only the event label. Leaving Zones stops monitoring. No
                  emergency services are contacted.
                </p>
                <button disabled={offline}>Queue zone report</button>
              </form>
            </details>
            {item.ack ? (
              "Acknowledged"
            ) : (
              <button
                onClick={() =>
                  A((list) =>
                    list.map((x) =>
                      x.id === item.id ? { ...x, ack: true } : x,
                    ),
                  )
                }
              >
                Acknowledge
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
