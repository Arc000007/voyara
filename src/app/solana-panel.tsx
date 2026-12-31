"use client";
import { useState } from "react";
import { solana, type Receipt } from "./solana-actions";
export default function SolanaPanel({
  kind,
  id = "",
  wallet,
}: {
  kind: string;
  id?: string;
  wallet?: string;
}) {
  const [result, set] = useState<Receipt>(),
    [busy, wait] = useState(false);
  const pass = kind === "Passport",
    check = kind === "Verify";
  async function submit(action: string, value = id) {
    wait(true);
    try {
      set(await solana(check ? "Passport" : kind, value, action));
    } catch {
      set({
        status: "Connection interrupted. Check the receipt before retrying.",
      });
    } finally {
      wait(false);
    }
  }
  const button = (action: string, label: string) => (
    <button
      type="button"
      className="v-button"
      disabled={busy}
      onClick={() => submit(action)}
    >
      {label}
    </button>
  );
  return (
    <details
      className="solana-panel"
      style={{ overflowWrap: "anywhere", marginBlock: "1rem" }}
    >
      <summary>
        Solana · {pass ? "Visit NFT" : check ? "Check a visit" : "Local proof"}
      </summary>
      <p>LiteSVM · Temporary local ledger. No public transaction or fees.</p>
      {check ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            e.currentTarget.reset();
            void submit("check", String(data.get("solcode")).trim());
          }}
        >
          <label>
            Solana visit code
            <input name="solcode" required maxLength={80} autoComplete="off" />
          </label>
          <button disabled={busy}>Verify Solana visit</button>
        </form>
      ) : (
        <>
          <p>
            {pass
              ? wallet
                ? "New mints use your linked Solana address."
                : "New mints use a temporary holder. Link a test wallet under Account before issuing to use its address."
              : "Sync the current record after changes. This proof does not dispatch help or file a police report."}
          </p>
          {button("sync", pass ? "Issue Solana passport" : "Sync Solana proof")}{" "}
          {button(pass ? "verify" : "read", "Check Solana receipt")}
          {pass &&
            result?.status === "Active" &&
            button("present", "Create 90-second code")}
          {pass && result?.mint && result.status !== "Revoked" && (
            <details>
              <summary>Revoke Solana visit</summary>
              {button("revoke", "Confirm Solana revocation")}
            </details>
          )}
        </>
      )}
      <p role="status">
        {busy ? "Checking local ledger…" : result?.status}
        {result?.behind ? " · Sync pending" : ""}
      </p>
      {result?.code && (
        <label>
          Single-use Solana code
          <input
            readOnly
            value={result.code}
            onFocus={(e) => e.target.select()}
          />
        </label>
      )}
      {result?.mint && (
        <p>
          Frozen SPL token ·{" "}
          {result.linked ? "Linked address at issuance" : "Temporary holder"}
          <br />
          Owner · {result.holder}
          <br />
          Mint · {result.mint}
        </p>
      )}
      {result?.record && (
        <p>
          Record · {result.record}
          <br />
          Latest signature · {result.signature}
        </p>
      )}
    </details>
  );
}
