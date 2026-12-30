"use client";
import NewsImport from "./news-import";
import { useState, useRef } from "react";
import { cities, sectors, categories } from "./cities";
import { classify, sourceHost } from "./advisory";
export default function Review() {
  const [headline, headlineChange] = useState(""),
    [source, sourceChange] = useState(""),
    [category, choose] = useState(""),
    [critical, mark] = useState(false);
  const [reported, setReported] = useState("");
  const review = useRef<HTMLInputElement>(null);
  const { topics, critical: signal } = classify(headline);
  const host = sourceHost(source);
  function invalidate() {
    if (review.current) review.current.checked = false;
  }
  return (
    <details>
      <summary>Publish a report</summary>
      <NewsImport
        select={(row) => {
          review.current?.form?.reset();
          invalidate();
          headlineChange(row.headline);
          sourceChange(row.source);
          setReported(row.reported);
          choose("");
          mark(false);
        }}
      />
      <form
        method="post"
        action="/actions"
        onChange={(e) => {
          if ((e.target as EventTarget) !== review.current) invalidate();
        }}
      >
        <input type="hidden" name="action" value="publishAdvisory" />
        <input type="hidden" name="section" value="Safety" />
        <label>
          Public headline
          <input
            required
            maxLength={160}
            name="headline"
            value={headline}
            onChange={(e) => {
              headlineChange(e.target.value);
              choose("");
              mark(false);
            }}
          />
        </label>
        <label>
          HTTPS source
          <input
            required
            type="url"
            name="source"
            maxLength={1000}
            value={source}
            onChange={(e) => sourceChange(e.target.value)}
          />
        </label>
        <label>
          Reported at (UTC)
          <input
            required
            type="datetime-local"
            name="reported"
            value={reported}
            onChange={(e) => setReported(e.target.value)}
          />
        </label>
        <div className="advisory-suggestion" aria-live="polite">
          <strong>Local review cues</strong>
          <p>
            {source
              ? host
                ? "Source domain · " + host
                : "Use an HTTPS source without embedded credentials."
              : "Check the original publication and time."}
          </p>
          <p>
            {topics.length
              ? "Possible topics · " + topics.join(", ")
              : "Choose a topic manually."}{" "}
            {signal
              ? "Urgency cue · " + signal
              : "No automatic priority. Review urgency manually."}
          </p>
          {(topics.length === 1 || signal) && (
            <button
              type="button"
              onClick={() => {
                invalidate();
                if (topics.length === 1) choose(topics[0]);
                if (signal) mark(true);
              }}
            >
              Apply review cues
            </button>
          )}
        </div>
        {Object.entries({ city: Object.keys(cities), sector: sectors }).map(
          ([name, options]) => (
            <label key={name}>
              {name}
              <select name={name} required defaultValue="">
                <option value="" disabled>
                  Choose {name}
                </option>
                {options.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
          ),
        )}
        <label>
          Classification
          <select
            name="category"
            required
            value={category}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="" disabled>
              Choose topic
            </option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Critical alert
          <input
            type="checkbox"
            name="critical"
            checked={critical}
            onChange={(e) => mark(e.target.checked)}
            value="yes"
          />
        </label>
        <label>
          Source and classification reviewed, no personal details
          <input
            ref={review}
            required
            type="checkbox"
            name="reviewed"
            value="yes"
          />
        </label>
        <button disabled={!host}>Publish report</button>
      </form>
    </details>
  );
}
