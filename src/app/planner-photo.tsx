"use client";
import { useScene, SceneNotice } from "./scene";
import { useRef, useState } from "react";

async function inspect(file: File) {
  if (
    !["image/jpeg", "image/png"].includes(file.type) ||
    file.size > 5 * 1024 * 1024
  )
    throw Error();
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 48;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error();
    ctx.drawImage(bitmap, 0, 0, 48, 48);
    const data = ctx.getImageData(0, 0, 48, 48).data;
    let dark = 0,
      bright = 0,
      opaque = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      opaque++;
      const light =
        0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      if (light < 35) dark++;
      if (light > 220) bright++;
    }
    const quality = !opaque
      ? "No opaque sample."
      : dark / opaque > 0.75
        ? "Mostly dark."
        : bright / opaque > 0.75
          ? "Mostly bright."
          : "Mixed brightness.";
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const { default: scan } = await import("jsqr");
    const hasCode = !!scan(
      ctx.getImageData(0, 0, canvas.width, canvas.height).data,
      canvas.width,
      canvas.height,
    );
    return [
      file.type,
      Math.ceil(file.size / 1024) + " KB",
      bitmap.width + " × " + bitmap.height,
      quality,
      hasCode
        ? "QR detected. Cover the code before sharing."
        : "Check manually for private details. Some codes may be missed.",
    ].join(" · ");
  } finally {
    bitmap.close();
  }
}

export default function Photo() {
  const [consent, allow] = useState(false);
  const [result, display] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const { match, classify } = useScene();
  const sequence = useRef(0);
  function clear() {
    sequence.current++;
    classify();
    if (input.current) input.current.value = "";
    display("");
    allow(false);
  }
  return (
    <article>
      <h2>Photo quality check</h2>
      <p>
        Check dimensions, brightness and visible QR codes in this browser before
        choosing evidence. JPEG or PNG up to 5 MB. No upload or location lookup.
      </p>
      <SceneNotice />
      <label className="plan-consent">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => (e.target.checked ? allow(true) : clear())}
        />
        Allow one local photo check
      </label>
      <label>
        Check a photo
        <input
          type="file"
          ref={input}
          accept="image/jpeg,image/png"
          disabled={!consent}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!consent || !file) return;
            const id = ++sequence.current;
            e.target.value = "";
            allow(false);
            display("Checking…");
            classify();
            try {
              const output = await inspect(file);
              if (sequence.current === id) {
                display(output);
                classify(file);
              }
            } catch {
              if (sequence.current === id)
                display(
                  "Cannot read this image. Choose a JPEG or PNG up to 5 MB.",
                );
            }
          }}
        />
      </label>
      <p role="status">
        {result} {match}
      </p>
      <button type="button" onClick={clear}>
        Clear photo check
      </button>
    </article>
  );
}
