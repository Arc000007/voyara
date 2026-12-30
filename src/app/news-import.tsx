"use client";
import { useRef, useState } from "react";
import { recent, sourceHost } from "./advisory";
type Story = { headline: string; source: string; reported: string };
function readFeed(xml: string) {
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
      node.querySelector("pubDate,published")?.textContent?.trim() || "";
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
    found.set(url.href, {
      headline,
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
  return (
    <div className="advisory-suggestion">
      <label>
        Review an RSS or Atom file
        <input
          type="file"
          accept=".rss,.xml,.atom"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const id = ++revision.current;
            show([]);
            message("Reading on this device…");
            try {
              if (file.size > 512000) throw Error();
              const rows = readFeed(await file.text());
              if (id !== revision.current) return;
              show(rows);
              message(
                rows.length
                  ? "Choose a headline to review. Nothing has been published."
                  : "No eligible stories in the past 24 hours.",
              );
            } catch {
              if (id === revision.current)
                message("Cannot read this feed. Use RSS or Atom up to 500 KB.");
            }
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
