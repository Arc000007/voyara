# Phase 13 · Local digital tourist passports

This is a local demonstration for synthetic visits. It does not issue government documents, prove identity at a checkpoint or dispatch assistance.

## Run

1. Use an isolated Voyara development database. Apply migrations 0008_passports and 0009_presentations with the existing migration workflow. Install the root dependencies with npm ci.
2. In chains, run npm ci --ignore-scripts and then node issuer.mjs. Keep this terminal open. The issuer runs a fresh Anvil instance on a random loopback port. Only the local Unix socket under chains/build connects it to the web server. No wallet files or RPC credentials are needed.
3. Start Voyara from the repository root. In a traveller test account link a disposable EVM address, add a trusted contact, and create a trip. Open Passport from the dashboard. Select the visit and contact, then choose Issue or renew.
4. Inspect the local receipt and copy the reference. A QR is shown only for active receipts. Refresh status after an external change. Extend the same trip's end date and issue again to renew. Revocation requires an explicit confirmation. Validity includes the whole final day in UTC.

## Boundaries

The issuer accepts only local requests and holds a fresh test signer in memory. The app checks the signed-in traveller and locks the account and selected records for issuance. The visit destination is a snapshot. Contact details are resolved privately at display time. No names, destination, phone numbers, notes or emails go to the issuer. A single-use code proves a current visit record only. It does not identify the person presenting it.

Anvil is disposable. Stopping the issuer destroys the chain. Receipts from an unavailable or replaced deployment show as unverified. Do not treat a cached screenshot, a copied reference or an unavailable result as authorization. Refresh to recheck the latest confirmed state. There is no durable outbox for a failure between chain confirmation and database commit. A lost response requires reconciliation before retrying in any future persistent deployment.

## Tests and rollback

Set TEST_PASSPORT=1 and run scripts/dashboard-test.mjs with the issuer and test web server running against the same disposable database. The tests use synthetic traveller sessions and a disposable linked address. They cover duplicate issuance, receipt tampering, account isolation, QR size, copy, renewal and revocation across sessions. Additional contract tests run with npm run test:evm in chains. For rollback stop the issuer and revert the web release. Retain the additive table until deletion requirements have been reviewed.

## Phase 14 · Independent checks

From an active passport choose Show one-time QR. A new presentation replaces the previous code. The server stores a digest for 60 seconds and checks the linked wallet. The verifier must be a different active account with the VERIFIER duty. Choose Verify, then scan a camera frame, open a PNG, JPEG or WebP image, or enter the displayed code. Camera and image processing stay in the browser. Stop camera releases the stream.

The server consumes a matching unexpired code atomically before rechecking the local receipt. A lost response or issuer failure requires a fresh code. The response contains a boolean. The verifier's event log records success or rejection without the holder, contact, wallet, QR value or destination. This is a bearer code. Anyone who sees an unused code can present it until it is consumed or expires. Legacy static references and unknown payloads cannot authorize a visit. The scanner recognizes both legacy field layouts in the browser. It reports the layout and an expiry warning, discards the payload and asks for a fresh proof. A supplied transaction hash alone does not establish the original issuer or holder. An authoritative migration source would be required to grant access.

## Phase 15 · Local access zones

Install the updated chains dependencies before starting the issuer. Apply migration 0010 before starting the dashboard. In Travellers, assign each issuer and verifier one of three local zones. Existing desks default to Zone 1. For this example select Zone 1 in Passport. Each desk uses its stored zone for pass actions. Visit verification works across zones. Use three separate synthetic accounts with the traveller, ISSUER and VERIFIER roles. In Passport, the traveller selects a purpose and generates a single-use QR. The receiving desk must select the same purpose. Codes cannot be reused or applied to another action.

1. Use Issue Zone 1 pass with the issuer's Verify tab. The service checks the active passport and confirms a mint event, wallet ownership and effective access. Refresh Passport to see the remaining minutes.
2. Use Zone 1 checkpoint with the verifier's Verify tab. Access depends on both the passport and the grant. A token in a wallet is insufficient.
3. Use Revoke Zone 1 pass with the issuer. Check a new checkpoint presentation to verify the denial.

The ERC-721 is non-transferable and uses the visit end time. One token is allowed per visit and zone. Revocation is final for that pair and leaves other zones unchanged. Renewal creates a new visit requiring a new grant. This local workflow does not manage separate physical zones or create Solana tokens. Do not use for physical admission.
