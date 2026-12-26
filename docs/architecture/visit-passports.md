# Phase 13 · Local digital tourist passports

This is a local demonstration for synthetic visits. It does not issue government documents, prove identity at a checkpoint or dispatch assistance.

## Run

1. Use an isolated Voyara development database. Apply migration 0008_passports with the existing migration workflow. Install the root dependencies with npm ci.
2. In chains, run npm ci --ignore-scripts and then node issuer.mjs. Keep this terminal open. The issuer runs a fresh Anvil instance on a random loopback port. Only the local Unix socket under chains/build connects it to the web server. No wallet files or RPC credentials are needed.
3. Start Voyara from the repository root. In a traveller test account link a disposable EVM address, add a trusted contact, and create a trip. Open Passport from the dashboard. Select the visit and contact, then choose Issue or renew.
4. Inspect the local receipt and copy the reference. A QR is shown only for active receipts. Refresh status after an external change. Extend the same trip's end date and issue again to renew. Revocation requires an explicit confirmation. Validity includes the whole final day in UTC.

## Boundaries

The issuer accepts only local requests and holds a fresh test signer in memory. The app checks the signed-in traveller and locks the account and selected records for issuance. The visit destination is a snapshot. Contact details are resolved privately at display time. No names, destination, phone numbers, notes or emails go to the issuer. The QR contains an opaque reference that is not sufficient to prove possession.

Anvil is disposable. Stopping the issuer destroys the chain. Receipts from an unavailable or replaced deployment show as unverified. Do not treat a cached screenshot, a copied reference or an unavailable result as authorization. Refresh to recheck the latest confirmed state. There is no durable outbox for a failure between chain confirmation and database commit. A lost response requires reconciliation before retrying in any future persistent deployment.

## Tests and rollback

Set TEST_PASSPORT=1 and run scripts/dashboard-test.mjs with the issuer and test web server running against the same disposable database. The tests use synthetic traveller sessions and a disposable linked address. They cover duplicate issuance, receipt tampering, account isolation, QR size, copy, renewal and revocation across sessions. Additional contract tests run with npm run test:evm in chains. For rollback stop the issuer and revert the web release. Retain the additive table until deletion requirements have been reviewed.
