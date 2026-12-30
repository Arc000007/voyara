"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
export function Delivery({ id }: { id: string }) {
  useEffect(() => {
    let cancelled = false,
      timer: ReturnType<typeof setTimeout>;
    async function record() {
      try {
        const response = await fetch("/actions", {
          method: "POST",
          body: new URLSearchParams({ id, action: "delivered" }),
        });
        if (response.status === 204 || response.status === 403) return;
      } catch {}
      if (!cancelled) timer = setTimeout(record, 10000);
    }
    void record();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [id]);
  return null;
}
export function Updates() {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (!document.hidden && navigator.onLine) router.refresh();
    }, 10000);
    return () => clearInterval(id);
  }, [router]);
  return <button onClick={() => router.refresh()}>Refresh status</button>;
}
export function ReportForm() {
  const [point, P] = useState(""),
    [message, M] = useState("");
  function locate() {
    M("Locating…");
    const fail = () => M("GPS unavailable. You can still submit.");
    if (!navigator.geolocation) return fail();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        P(coords.latitude.toFixed(5) + "," + coords.longitude.toFixed(5));
        M("");
      },
      fail,
      { timeout: 8000 },
    );
  }
  return (
    <form
      method="post"
      action="/actions"
      onSubmit={(e) => {
        if (!navigator.onLine) {
          e.preventDefault();
          M("Offline. Report not sent. Retry when connected.");
        }
      }}
    >
      <input type="hidden" name="action" value="reportIncident" />
      <input type="hidden" name="section" value="Help" />
      <label>
        Incident
        <select name="kind">
          <option>Panic</option>
          <option>Zone</option>
          <option>Anomaly</option>
        </select>
      </label>
      <label>
        Optional details
        <input name="note" maxLength={400} />
      </label>
      <input type="hidden" name="location" value={point} />
      {point ? (
        <button type="button" onClick={() => P("")}>
          Remove GPS point
        </button>
      ) : (
        <button
          type="button"
          disabled={message === "Locating…"}
          onClick={locate}
        >
          Attach GPS once
        </button>
      )}
      <span role="status">{message}</span>
      <button>Queue local report</button>
    </form>
  );
}
