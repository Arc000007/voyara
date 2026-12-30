"use client";
import { useEffect, useState } from "react";
import { cities } from "./cities";
type Item = {
  title: string;
  event: string;
  section: string;
  seen: boolean;
  created: string;
};
export default function Feed() {
  const [city, C] = useState(""),
    [items, I] = useState<Item[]>([]),
    [message, M] = useState("Connecting…");
  const url = "/api/alerts?city=" + encodeURIComponent(city);
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const res = await fetch(url, {
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(9000),
          ]),
          cache: "no-store",
        });
        if (!res.ok) throw Error();
        const data = await res.json();
        if (!controller.signal.aborted) {
          I(data);
          M("Updated every 10 seconds");
        }
      } catch {
        if (!controller.signal.aborted) {
          I([]);
          M("Disconnected. Retrying…");
        }
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(load, 10000);
      }
    }
    void load();
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [url]);
  return (
    <>
      <label>
        Critical city reports
        <select
          value={city}
          onChange={(e) => {
            I([]);
            C(e.target.value);
          }}
        >
          <option value="">Off</option>
          {Object.keys(cities).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <p role="status">{message}</p>
      {items.map((item) => (
        <article key={item.event}>
          <a href={"?section=" + item.section}>{item.title}</a>
          <p>{new Date(item.created).toLocaleString()}</p>
          {item.seen ? (
            "Read"
          ) : (
            <button
              onClick={async () => {
                try {
                  const res = await fetch(url, {
                    method: "POST",
                    body: JSON.stringify({ event: item.event }),
                  });
                  if (!res.ok) throw Error();
                  I((list) =>
                    list.map((i) =>
                      i.event === item.event ? { ...i, seen: true } : i,
                    ),
                  );
                } catch {
                  M("Could not mark read. Retry.");
                }
              }}
            >
              Mark read
            </button>
          )}
        </article>
      ))}
    </>
  );
}
