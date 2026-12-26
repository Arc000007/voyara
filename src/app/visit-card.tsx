"use client";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Copy, Navigation } from "lucide-react";
import type { Visit } from "./visit";
export default function VisitCard({
  visit,
  status,
  block,
  contact,
}: {
  visit: Visit;
  status: string;
  block?: number;
  contact: string;
}) {
  const [notice, setNotice] = useState("");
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
            <QRCodeSVG
              className="visit-code"
              size={164}
              marginSize={4}
              title="Passport reference"
              value={"voyara:visit:v1:" + visit.ref}
            />
          )}
        </div>
      </div>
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
        <p role="status">{notice}</p>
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
