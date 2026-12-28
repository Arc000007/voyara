"use client";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Copy, Navigation } from "lucide-react";
import { accessZones } from "./access";
import type { Visit } from "./visit";
export default function VisitCard({
  visit,
  status,
  block,
  contact,
  zone,
}: {
  visit: Visit;
  status: string;
  block?: number;
  contact: string;
  zone: string[];
}) {
  const [selected, setSelected] = useState(1);
  const [purpose, setPurpose] = useState("visit");
  const [notice, setNotice] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!code) return;
    const timer = setTimeout(() => setCode(""), 60000);
    return () => clearTimeout(timer);
  }, [code]);
  const dates = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  return (
    <section className="visit">
      <div className="visit-face">
        <div className="visit-line">
          <b>
            <Navigation size={18} fill="currentColor" /> Voyara
          </b>
          <span>{status}</span>
        </div>
        <p>LOCAL TOURIST PASS</p>
        <h2>{visit.destination}</h2>
        <div className="visit-line">
          <div>
            {dates.format(visit.start * 1000)} –{" "}
            {dates.format(visit.end * 1000 - 1)} UTC
            <p>
              {visit.holder.slice(0, 8)}…{visit.holder.slice(-6)}
            </p>
          </div>
          {status === "active" && (
            <label>
              Access zone
              <select
                disabled={loading}
                value={selected}
                onChange={(e) => {
                  setSelected(Number(e.target.value));
                  setCode("");
                  setNotice("");
                }}
              >
                {accessZones.map((n, i) => (
                  <option value={n} key={n}>
                    {zone[i]}
                  </option>
                ))}
              </select>
            </label>
          )}
          {status === "active" && (
            <label>
              Code purpose
              <select
                disabled={loading}
                value={purpose}
                onChange={(e) => {
                  setPurpose(e.target.value);
                  setCode("");
                }}
              >
                <option value="visit">Verify visit</option>
                <option value="grant">Issue Zone {selected} pass</option>
                <option value="checkpoint">Zone {selected} checkpoint</option>
                <option value="withdrawPass">
                  Revoke Zone {selected} pass
                </option>
              </select>
            </label>
          )}
          {status === "active" && (
            <button
              disabled={loading}
              className="v-button"
              onClick={async () => {
                setCode("");
                setNotice("");
                setLoading(true);
                try {
                  const r = await fetch("/api/verify", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "present",
                      purpose,
                      accessZone: selected,
                      ref: visit.ref,
                    }),
                  });
                  if (!r.ok) throw Error();
                  setCode((await r.json()).code);
                } catch {
                  setNotice(
                    "Could not present this visit. Check your wallet and refresh.",
                  );
                } finally {
                  setLoading(false);
                }
              }}
            >
              {code ? "Replace code" : "Show one-time QR"}
            </button>
          )}
          {status === "active" && code && (
            <>
              <QRCodeSVG
                className="visit-code"
                size={164}
                marginSize={4}
                title="Single-use verification"
                value={"voyara:check:v1:" + code}
              />
              <div>
                Valid once for up to 60 seconds
                <p className="manual-code">{code}</p>
              </div>
            </>
          )}
        </div>
      </div>
      <p role="status">{notice}</p>
      <p>Trusted contact · {contact}</p>
      <details>
        <summary>Explore local receipt</summary>
        <p>Local EVM · 31337 {block && "· Block " + block}</p>
        {Object.entries({
          Reference: visit.ref,
          Transaction: visit.hash,
          Contract: visit.contract,
          Wallet: visit.holder,
        }).map(([key, value]) => (
          <div key={key}>
            <b>{key}</b>
            <p>{value}</p>
          </div>
        ))}
        <button
          className="v-button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(visit.ref);
              setNotice("Reference copied.");
            } catch {
              setNotice("Select the reference above to copy it.");
            }
          }}
        >
          <Copy />
          Copy reference
        </button>
      </details>
      {block && status !== "revoked" && (
        <details>
          <summary>Revoke passport</summary>
          <form method="post" action="/api/passport">
            <input type="hidden" name="ref" value={visit.ref} />
            <button className="danger" name="action" value="revoke">
              Confirm revocation
            </button>
          </form>
        </details>
      )}
    </section>
  );
}
