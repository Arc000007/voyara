"use client";
import { useState } from "react";
import type { Settlement } from "./visit";
export default function ReplayStay({ id }: { id: string }) {
  const [busy, B] = useState(false),
    [receipt, R] = useState<Settlement | null>(null),
    [error, E] = useState(false);
  return (
    <details>
      <summary>Local escrow replay</summary>
      <p>
        Rehearse this completed booking with disposable wallets on Anvil. One
        test wei represents one rupee. This does not pay a hotel or change your
        booking.
      </p>
      <button
        disabled={busy}
        onClick={async () => {
          B(true);
          E(false);
          R(null);
          try {
            const res = await fetch("/api/escrow", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id }),
            });
            if (!res.ok) throw Error();
            R(await res.json());
          } catch {
            E(true);
          } finally {
            B(false);
          }
        }}
      >
        {busy ? "Checking settlement…" : "Run escrow replay"}
      </button>
      {error && (
        <p role="alert">
          Replay unavailable. Check vendor eligibility and the local issuer.
        </p>
      )}
      {receipt && (
        <div style={{ overflowWrap: "anywhere" }}>
          <p>Verified local payout · {receipt.payout} test wei</p>
          <p>
            {receipt.disputed
              ? "Dispute resolved · Guest refund " +
                receipt.refund +
                " test wei"
              : "Funded → Confirmed → Checked in → Released"}
          </p>
          <p>
            Contract deadline ·{" "}
            {new Date(receipt.deadline * 1000).toISOString()}
          </p>
          <p>Reference · {receipt.ref}</p>
          <p>Contract · {receipt.address}</p>
          <p>
            Block {receipt.block} · {receipt.hash}
          </p>
        </div>
      )}
    </details>
  );
}
