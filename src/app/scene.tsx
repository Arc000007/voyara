"use client";
import { useEffect, useRef, useState } from "react";

export function useScene() {
  const job = useRef<Worker | null>(null);
  const [match, show] = useState("");
  function cancel() {
    job.current?.terminate();
    job.current = null;
  }
  useEffect(() => cancel, []);
  function classify(file?: File) {
    cancel();
    show("");
    if (!file) return;
    const unavailable = "Photo classification unavailable.";
    try {
      const worker = new Worker("/classifier/worker.mjs", { type: "module" });
      job.current = worker;
      show("Checking scene on device…");
      function finish(text: string) {
        if (job.current !== worker) return;
        clearTimeout(timer);
        cancel();
        show(text);
      }
      const timer = setTimeout(() => finish(unavailable), 30000);
      worker.onmessage = (e) => finish(e.data);
      worker.onerror = () => finish(unavailable);
      worker.postMessage(file);
    } catch {
      cancel();
      show(unavailable);
    }
  }
  return { match, classify };
}

export function SceneNotice() {
  return (
    <p>
      Experimental local check for cyclone, earthquake, flood or wildfire
      imagery. Even ordinary photos can match. This cannot confirm or rule out
      danger. No alerts are sent.
    </p>
  );
}

export function IncidentImage() {
  const { match, classify } = useScene();
  const input = useRef<HTMLInputElement>(null);
  const [allowed, allow] = useState(false);
  function check(enabled: boolean) {
    const file = input.current?.files?.[0];
    classify(
      enabled &&
        file &&
        file.size <= 3 * 1024 * 1024 &&
        ["image/jpeg", "image/png"].includes(file.type)
        ? file
        : undefined,
    );
  }
  return (
    <>
      <SceneNotice />
      <label className="plan-consent">
        <input
          type="checkbox"
          checked={allowed}
          onChange={(e) => {
            allow(e.target.checked);
            check(e.target.checked);
          }}
        />
        Automatically classify on this device before attaching
      </label>
      <label>
        JPEG or PNG up to 3 MB
        <input
          ref={input}
          required
          name="image"
          type="file"
          accept="image/jpeg,image/png"
          onChange={() => check(allowed)}
        />
      </label>
      <p role="status">{match}</p>
    </>
  );
}
