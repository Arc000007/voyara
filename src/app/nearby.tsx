"use client";
import { useState, useRef, useEffect } from "react";
import { LocateFixed, ArrowUpRight } from "lucide-react";
import { categories, query, rank, type Category } from "./proximity";
import "./nearby.css";
export default function Nearby() {
  const [lat, L] = useState(""),
    [lon, G] = useState(""),
    [radius, R] = useState(1000),
    [category, C] = useState<Category>("Essential services");
  const [results, set] = useState<ReturnType<typeof rank>>([]),
    [active, A] = useState(0),
    [message, M] = useState(""),
    [busy, B] = useState(false);
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);
  function reset() {
    current.current?.abort();
    set([]);
    M("");
    A(0);
    B(false);
  }
  function start() {
    reset();
    B(true);
    const controller = new AbortController();
    current.current = controller;
    return controller.signal;
  }
  function locate() {
    const signal = start();
    function fail() {
      if (!signal.aborted) {
        B(false);
        M("Location unavailable. Enter coordinates or try GPS again.");
      }
    }
    if (!navigator.geolocation) return fail();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!signal.aborted) {
          L(coords.latitude.toFixed(5));
          G(coords.longitude.toFixed(5));
          B(false);
        }
      },
      fail,
      { timeout: 9000, maximumAge: 0 },
    );
  }
  async function search() {
    const signal = start();
    try {
      const response = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        body: new URLSearchParams({
          data: query(category, +lat, +lon, radius),
        }),
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
      });
      if (!response.ok) throw Error();
      const data = await response.json();
      if (signal.aborted) return;
      if (data.remark || !Array.isArray(data.elements)) throw Error();
      const time = Date.parse(data.osm3s?.timestamp_osm_base);
      if (!Number.isFinite(time) || Date.now() - time > 86400000) {
        M("Map data is outdated or undated. Retry later.");
        return;
      }
      const list = rank(data.elements, +lat, +lon, radius);
      set(list);
      M(
        list.length
          ? "Map updated " +
              new Date(time).toLocaleString() +
              (data.elements.length >= 500 ? " · Partial coverage" : "")
          : "No matches. Change the radius or category.",
      );
    } catch {
      if (!signal.aborted) M("Search unavailable. Retry in a moment.");
    } finally {
      if (!signal.aborted) B(false);
    }
  }
  return (
    <section className="near">
      <h2>Explore around you</h2>
      <p>
        Use GPS or enter coordinates. Search shares your location rounded to
        three decimal places with Overpass. Directions opens OpenStreetMap with
        both points.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
        onChange={reset}
      >
        <button type="button" disabled={busy} onClick={locate}>
          <LocateFixed size={18} /> Use GPS
        </button>
        <label>
          Latitude
          <input
            required
            type="number"
            step="any"
            min="-90"
            max="90"
            value={lat}
            onChange={(e) => L(e.target.value)}
          />
        </label>
        <label>
          Longitude
          <input
            required
            type="number"
            step="any"
            min="-180"
            max="180"
            value={lon}
            onChange={(e) => G(e.target.value)}
          />
        </label>
        <label>
          Category
          <select
            value={category}
            onChange={(e) => C(e.target.value as Category)}
          >
            {Object.keys(categories).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Radius
          <select value={radius} onChange={(e) => R(+e.target.value)}>
            {[500, 1000, 2000, 5000].map((n) => (
              <option key={n} value={n}>
                {n} m
              </option>
            ))}
          </select>
        </label>
        <button className="v-button" disabled={busy}>
          Search nearby
        </button>
      </form>
      <p role="status">{busy ? "Working…" : message}</p>
      {results.length > 0 && (
        <div className="near-grid">
          <div>
            <div
              className="near-map"
              aria-label="Local map, north up"
              role="group"
            >
              N
              {results.map((p, i) => (
                <button
                  key={i}
                  aria-label={"Locate " + p.name}
                  aria-pressed={active === i}
                  style={{ left: p.left + "%", top: p.top + "%" }}
                  onClick={() => A(i)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <p>
              Centre · Search origin
              <br />
              {radius} m radius · Straight-line distances
            </p>
          </div>
          <ol>
            {results.map((p, i) => (
              <li key={i} className={active === i ? "chosen" : ""}>
                <button onClick={() => A(i)}>
                  <strong>
                    {i + 1}. {p.name}
                  </strong>
                  <br />
                  {p.kind} · {Math.round(p.distance)} m
                </button>
                {active === i && (
                  <a
                    target="_blank"
                    rel="noreferrer"
                    href={
                      "https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route=" +
                      encodeURIComponent(
                        Number(lat) + "," + Number(lon) + ";" + p.y + "," + p.x,
                      )
                    }
                  >
                    Walking directions <ArrowUpRight size={15} />
                  </a>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
      <p>
        Up to 12 named places from{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          rel="noreferrer"
          target="_blank"
        >
          © OpenStreetMap contributors
        </a>
        . Coverage varies. Opening hours and emergency availability are
        unverified.
      </p>
    </section>
  );
}
