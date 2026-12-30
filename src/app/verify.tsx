"use client";
import { useEffect, useRef, useState } from "react";
import { rejection } from "./legacy-code";
import { ScanLine } from "lucide-react";

export default function Verify({
  issuing,
  accessZone,
}: {
  accessZone: number;
  issuing: boolean;
}) {
  const [purpose, setPurpose] = useState(issuing ? "grant" : "visit");
  const video = useRef<HTMLVideoElement>(null);
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState(false);
  useEffect(() => {
    if (!live) return;
    const hide = () => {
      if (document.hidden) setLive(false);
    };
    document.addEventListener("visibilitychange", hide);
    let stream: MediaStream | undefined;
    let cancelled = false;
    const stop = () => stream?.getTracks().forEach((track) => track.stop());
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: "environment" } })
      .then((value) => {
        stream = value;
        if (cancelled || !video.current) stop();
        else video.current.srcObject = stream;
      })
      .catch(() => {
        if (cancelled) return;
        setNote("Camera unavailable. Choose an image or paste a code.");
        setLive(false);
      });
    return () => {
      document.removeEventListener("visibilitychange", hide);
      cancelled = true;
      stop();
    };
  }, [live]);
  async function decode(file?: File) {
    setNote("");
    setCode("");
    let image: ImageBitmap | undefined;
    try {
      if (file && file.size > 8000000) throw Error();
      image = await createImageBitmap(file ?? video.current!);
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
      canvas.width = image.width * scale;
      canvas.height = image.height * scale;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const { default: read } = await import("jsqr");
      const result = read(
        ctx.getImageData(0, 0, canvas.width, canvas.height).data,
        canvas.width,
        canvas.height,
      );
      if (!result) throw Error();
      if (!/^voyara:check:v1:[a-f0-9]{32}$/.test(result.data)) {
        setLive(false);
        setNote(rejection(result.data));
        return;
      }
      setCode(result.data);
      setLive(false);
    } catch {
      setNote("Could not read a QR. Try a clearer image under 8 MB.");
    } finally {
      image?.close();
    }
  }
  return (
    <section>
      <h2>
        <ScanLine /> {issuing ? "Manage Zone " + accessZone : "Check a visit"}
      </h2>
      <p>
        Ask the traveller for a new single-use code. Images stay on this device.
        Select the same purpose as the traveller.
      </p>
      <div className="wallet-actions">
        <button
          className="v-button"
          onClick={() => {
            if (!navigator.mediaDevices?.getUserMedia)
              return setNote("Camera unavailable.");
            setLive(!live);
            setNote("");
          }}
        >
          {live ? "Stop camera" : "Use camera"}
        </button>
        {live && (
          <button className="v-button" onClick={() => decode()}>
            Scan frame
          </button>
        )}
      </div>
      {live && (
        <video
          ref={video}
          muted
          autoPlay
          playsInline
          style={{ maxHeight: 320 }}
        />
      )}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!/^(?:voyara:check:v1:)?[a-f0-9]{32}$/.test(code.trim())) {
            setLive(false);
            setCode("");
            setNote(rejection(code));
            return;
          }
          const ref = String(
            new FormData(e.currentTarget).get("reference") ?? "",
          )
            .trim()
            .toLowerCase();
          if (ref && !/^0x[a-f0-9]{64}$/.test(ref)) {
            setNote("Enter the full Voyara reference or leave it blank.");
            return;
          }
          setBusy(true);
          setNote("");
          setLive(false);
          try {
            const r = await fetch("/api/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "check",
                code,
                purpose,
                ref: ref || undefined,
              }),
            });
            if (!r.ok) throw Error();
            setNote(
              (await r.json()).valid
                ? purpose === "visit"
                  ? "Active visit confirmed."
                  : purpose === "grant"
                    ? "Zone pass issued."
                    : purpose === "withdrawPass"
                      ? "Zone pass revoked."
                      : "Zone access confirmed."
                : "Not verified. Request a new code.",
            );
          } catch {
            setNote("Verification unavailable. No confirmation.");
          } finally {
            setBusy(false);
            setCode("");
          }
        }}
      >
        <label>
          Purpose
          <select
            disabled={busy}
            value={purpose}
            onChange={(e) => {
              setPurpose(e.target.value);
              setCode("");
              setNote("");
            }}
          >
            {issuing ? (
              <>
                <option value="grant">Issue Zone {accessZone} pass</option>
                <option value="withdrawPass">
                  Revoke Zone {accessZone} pass
                </option>
              </>
            ) : (
              <>
                <option value="visit">Verify visit</option>
                <option value="checkpoint">Zone {accessZone} checkpoint</option>
              </>
            )}
          </select>
        </label>
        <label>
          QR image
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) decode(file);
              e.target.value = "";
            }}
          />
        </label>
        <label>
          Single-use code
          <input
            required
            autoComplete="off"
            maxLength={8192}
            spellCheck={false}
            onPaste={(e) => {
              const value = e.clipboardData.getData("text");
              if (!value.trim().startsWith("{")) return;
              e.preventDefault();
              setCode("");
              setLive(false);
              setNote(rejection(value));
            }}
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setNote("");
            }}
          />
        </label>
        {purpose === "visit" && (
          <label>
            Visit reference (optional)
            <input
              name="reference"
              autoComplete="off"
              spellCheck={false}
              maxLength={66}
              placeholder="Match a receipt with this one-time code"
              disabled={busy}
              onChange={() => setNote("")}
            />
          </label>
        )}
        <button disabled={busy}>
          {issuing
            ? purpose === "grant"
              ? "Issue pass"
              : "Revoke pass"
            : "Check visit"}
        </button>
      </form>
      <p role="status">{note}</p>
    </section>
  );
}
