# Integrated local preview

This is an engineering preview. No money moves, no responder is notified, and no agency accepts filings here. Use synthetic data. Apply migrations 0015 through 0018 in order on a disposable database. Do not apply these changes to a shared service without a tested backup and rollback.

## Disputes and documents

In Bookings, open a dispute on a checked-in or completed stay with a reviewed vendor. Participants see the recorded policy and amount. An administrator can record one balanced refund and vendor split. This local decision does not execute a contract settlement. Each authorized contributor can upload one re-encoded image to the relevant incident, complaint or dispute. Only authorized participants and admins may retrieve it. Downloads expire after 30 days. Expired bytes are removed on later uploads, not on a scheduled retention job.

Published managed properties have downloadable JSON metadata for the property, active rooms, reviewed brand and cancellation policy. The download exposes a CIDv1 raw block identifier. Supplying a different cid query parameter returns 410. Migration 0019 registers the current public CID per property. The local /ipfs/[cid] handler rebuilds the public bytes and checks integrity. Invalid identifiers return 400, missing or unpublished entries return 404 and changed content returns 410 until the index is refreshed. There is no external IPFS publishing, pinning or public gateway. Private evidence never belongs in that metadata.

## Market and sandbox checkout

Use Market with two traveller accounts. Claim test TRAVEL once per account. A future confirmed local stay can be converted and listed. The buyer accepts the current offer and price. The transaction cancels the prior reservation and creates a new one without copying private requests. The seller receives the price less a one percent rounded-down fee. Changes invalidate listings. A simulated checkout must be refunded before listing. Approve and decline use no real payment instruments. Test deposits are personal positions without real yield. Volume is measured from local test sales. The pool leaderboard reports a hypothetical fee APR. No real exchange, payment processor or liquidity protocol is connected.

## Planner and communications

Create a trip, then open Planner. Save time, activity and estimated cost. Concurrent edits are revision checked. Only recent same-city reviewed reports are included. Incident drafts require manual submission. Microphone use requires explicit consent and on-device browser support. Phrase translations are limited to a built-in vocabulary. Text works without the microphone. See [local photo checks](assistant-checks.md) for scene limitations. General translation and provider evaluations remain open.

Alerts polls every ten seconds while mounted and supports a city selection, incident and support updates, and per-account read markers. Admin counts are a snapshot on page load. This is in-app polling without push delivery or responder guarantees.

## Validation and release

The disposable PostgreSQL, Chrome and local Anvil run used a production build with synthetic sessions. The following checks passed together.

- [Browser readiness](../../scripts/readiness-browser.mjs) checked health, frame protection, manifest icons and offline navigation. Only the generic recovery page is cached.
- [Booking checks](../../scripts/booking-test.mjs) checked price and inventory protection, competing reservations and original confirmation preservation.
- [Dashboard checks](../../scripts/dashboard-test.mjs) ran with TEST_PASSPORT=1. The suite exercised the [planner](../../scripts/planner-check.mjs) and [cross-account workflows](../../scripts/workflows-check.mjs), local receipt verification, access isolation and alert acknowledgement.

Run these only on an isolated local test service. The test sessions are synthetic. A passing preview run is insufficient to publish a release. Run node scripts/check-parity.mjs --release to identify an incomplete release gate. Before production, verify all coverage entries, real device accessibility, load limits, recovery from backup, secrets provisioning, identity configuration, privacy retention and approved external services. Run the health check after deployment. On failure stop writes, restore the previous tested application and compatible database snapshot in isolation, verify readiness and reconcile newer writes before reopening. The [isolated recovery drill](../audit/release-evidence.md) covers a synthetic database only. No public deployment has been performed.

## Readiness monitoring

Use npm run health --silent from the application environment to check /api/health once. Exit 0 requires HTTP 200 with a JSON ready flag set to true. Redirects, timeout after five seconds, malformed responses, database schema failures and outages exit 1. Output is a single JSON line with time, status, readiness and elapsed milliseconds. A scheduler can collect these lines without credentials. No remote monitoring account, scheduler or paging service is configured. Run npm run test:readiness to exercise both origins and local fault cases. This covers application readiness only. A green probe makes no assertion about issuer, responder, supplier or chain availability.
