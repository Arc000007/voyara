"use client";
import { useEffect, useState } from "react";
import { price } from "./dates";
export default function DirectoryQuote({
  observed,
  total,
  remaining,
}: {
  observed: string;
  total: number | null;
  remaining: number;
}) {
  const [expired, expire] = useState(false);
  useEffect(() => {
    const start = Date.now();
    const refresh = () => {
      if (Date.now() - start >= remaining) expire(true);
    };
    const timer = setTimeout(() => expire(true), remaining);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [remaining]);
  return (
    <p role="status">
      {expired ? (
        "Quote expired. Check the hotel website."
      ) : (
        <>
          Recorded by staff ·{" "}
          {total === null
            ? "Sold out for this search"
            : price(total) + " total for this search"}{" "}
          · {observed.slice(0, 16)} UTC. Confirm current terms with the hotel.
        </>
      )}
    </p>
  );
}
