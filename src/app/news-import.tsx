"use client";
import { useRef, useState } from "react";
import { recent, sourceHost } from "./advisory";
type Story = { headline: string; source: string; reported: string };
function readFeed(xml: string, usgs = false) {
  if (/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(xml)) throw Error();
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw Error();
  const found = new Map<string, Story>();
  const now = Date.now();
  for (const node of doc.querySelectorAll(
    "rss > channel > item,feed > entry",
  )) {
    const headline = node
      .querySelector("title")
      ?.textContent?.trim()
      .replace(/\s+/g, " ");
    const link = node.querySelector('link[rel="alternate"],link:not([rel])');
    const source = (
      link?.getAttribute("href") ||
      link?.textContent ||
      ""
    ).trim();
    const date =
      node
        .querySelector(usgs ? "updated" : "pubDate,published")
        ?.textContent?.trim() || "";
    const time = Date.parse(date);
    if (
      !headline ||
      headline.length > 160 ||
      /[<>]/.test(headline) ||
      !sourceHost(source) ||
      source.length > 1000 ||
      !recent(time, now) ||
      !/(?:GMT|UTC|Z|[+-]\d\d:?\d\d)$/i.test(date)
    )
      continue;
    const url = new URL(source);
    if (url.search || url.hash) continue;
    if (
      usgs &&
      (url.origin !== "https://earthquake.usgs.gov" ||
        !url.pathname.startsWith("/earthquakes/eventpage/") ||
        headline.length > 147)
    )
      continue;
    found.set(url.href, {
      headline: usgs ? "Earthquake · " + headline : headline,
      source: url.href,
      reported: new Date(time).toISOString().slice(0, 16),
    });
    if (found.size === 50) break;
  }
  return [...found.values()];
}
export default function NewsImport({
  select,
}: {
  select: (row: Story) => void;
}) {
  const [items, show] = useState<Story[]>([]);
  const [note, message] = useState("");
  const revision = useRef(0);
  async function load(read: () => Promise<string>, usgs = false) {
    const id = ++revision.current;
    show([]);
    message(
      usgs ? "Fetching public earthquake updates…" : "Reading on this device…",
    );
    try {
      const xml = await read();
      if (id !== revision.current) return;
      if (xml.length > 512000) throw Error();
      const rows = readFeed(xml, usgs);
      show(rows);
      message(
        rows.length
          ? "Choose a headline to review. Nothing has been published."
          : "No eligible stories in the past 24 hours.",
      );
    } catch {
      if (id === revision.current)
        message(
          usgs
            ? "USGS unavailable. Conditions unknown. Try again or import a file."
            : "Cannot read this feed. Use RSS or Atom up to 500 KB.",
        );
    }
  }
  return (
    <div className="advisory-suggestion">
      <button
        type="button"
        onClick={() =>
          load(async () => {
            const response = await fetch(
              "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.atom",
              {
                credentials: "omit",
                cache: "no-store",
                referrerPolicy: "no-referrer",
                redirect: "error",
                signal: AbortSignal.timeout(10000),
              },
            );
            if (!response.ok) throw Error();
            return response.text();
          }, true)
        }
      >
        Refresh USGS earthquakes
      </button>
      <p>
        Worldwide, magnitude 4.5 and above. Uses the USGS update time. Check
        local relevance before publishing. Refresh contacts USGS without sending
        your location.
      </p>
      <label>
        Review an RSS or Atom file
        <input
          type="file"
          accept=".rss,.xml,.atom"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            await load(async () => {
              if (file.size > 512000) throw Error();
              return file.text();
            });
          }}
        />
      </label>
      <p>
        Use authorized public feeds with direct HTTPS links. The file stays on
        this device. Check the source, city and category before publishing.
      </p>
      <p role="status">{note}</p>
      {items.map((row) => (
        <p key={row.source}>
          <button
            type="button"
            onClick={() => {
              select(row);
              show([]);
              message("Draft ready for review.");
            }}
          >
            {row.headline} · {sourceHost(row.source)}
          </button>
        </p>
      ))}
    </div>
  );
}
