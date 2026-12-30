# Local release evidence for the local workflow review

See [the 14-group handoff](production-handoff.md) for the latest test boundaries.

## Follow-up to ff4ae73

A clean production build served the integrated Chrome checks with a disposable PostgreSQL database. All 24 explicit routes passed targeted assertions. The browser suite also checked that unsupported manual QR content stays local, tracker-tagged duplicates do not inflate crime counts, and the planner summary excludes other cities and expired reports. Hotel tests covered a reconnected wallet, a fresh review, stale and future prices on amendments, and unchanged booking length after denial. The cold restore verified the enrollment, CID and delivery columns.

Anvil passed issuance, renewal, revocation, zone and escrow tests. LiteSVM passed an intentionally failed SPL issue with no residual mint or token account, successful retry, duplicate refusal and independent issuance. The shared account decoder checks the token program, holder, mint, supply, frozen state and removed authorities. Anza platform tools v1.59 built all three locked Anchor programs. Combined Anchor and SPL issuance passed in LiteSVM. Receipt and replay counts were four for the temporary pass, three for emergency alerts and five for e-FIR. Docker Desktop returned exit 125 before the separate Agave container started because its internal metadata filesystem was read-only. Agave runtime assertions remain unverified. No external performance, legal or production claims follow from these tests.

Scope: synthetic accounts and reservations in a disposable PostgreSQL cluster, Chrome, private Anvil chain 31337 and LiteSVM. No live credentials, agency delivery, supplier booking or financial settlement. The release gate stays closed until the remaining checks are reviewed.

| Group | Exercised in this revision | Remaining release evidence |
|---|---|---|
| V02 | Camera frame from a synthetic stream, image upload, single-use challenge, expiry and replay denial | Approved examples and validation rules for both legacy QR shapes, physical cameras. Unknown codes fail closed. |
| V03 | Completed-stay reconciliation, disputed 60/40 settlement, deadlines and refund branches on Anvil | Production wallet authorization and durable chain reconciliation are outside this local simulation. |
| V04 | Queued incidents, local desk delivery, escalation, acknowledgement, private images and location removal | External responder authorization and independently confirmed delivery. |
| V06 | EVM lifecycle, standalone SPL and combined Anchor plus SPL in LiteSVM | Independent Agave runtime check. |
| V08 | Photo, local quote, reservation concurrency and immutable original terms | A wallet link has been checked locally. External fulfillment and payout remain disabled. |
| V09 | Withdrawal, stale offer rejection, purchase, resale, ownership, expiry and inventory | [Exchange details](../architecture/market.md). Credits are synthetic. |
| V13 | Vendor review, enforcement on suspension and denial of suspended escrow replays | Reviewed wallet changes tested. External identity and settlement remain pending. |
| V14 | Access denial, evidence expiry, balanced final decision and replay against a reviewed booking | Real settlement remains disabled. |
| V15 | Local CID gateway, missing object and stale CID rejection, private images | No public gateway or pinning configured. |
| V16 | Test wallet, pool positions, stale offers, fees, resale, volume and pool ranking | Hypothetical annualized fees are not earned yield. |
| V17 | Sector counts, time bands, colour legend and no-data handling | Required permission and provenance for the Pune workbook remain unknown. |
| V18 | Confirmed city selection, topic classification, critical flags, source links, expiry | City proximity is limited to three centres. No live news provider. |
| V19 | Isolated in-app updates, city selection, retry after failure, deduplicated reads and age limits | Polling only. No operating-system push. |
| V20 | [Voice controls and fallback](../architecture/assistant-checks.md) | Physical microphone and installed language packs. |
| V21 | Consent-based local photo quality, itinerary advisory isolation, incident drafts, phrase translation | No semantic photo inference, unrestricted translation or fresh external model evaluation. |
| V22 | [Navigation, keyboard access and mobile recovery](../architecture/navigation.md) | Screen reader and physical device review. |
| V23 | Six duty assignments, access boundaries, end-session, suspension, reactivation and erasure | Production identity-provider validation. |
| V24 | Local stock and directory separation, quote provenance | Local directory mapping and duplicate checks passed. No live supplier contract. |
| V25 | Readiness checks application tables. All 22 migrations applied. Offline cold copy restored in an isolated drill. | No live monitoring, production upgrade or failover performed. |
| V26 | Browser, account isolation, offline recovery, chain and concurrency suites | External integrations, performance budgets and complete release matrix remain unverified. |

## Extended local acceptance

The directory workflow exercised guest count isolation, sold-out updates, stale and future rejection, duplicate refusal and removal. Historical safety tests covered absent versus zero cells, city changes, authorization, invalid input, duplicate publication and withdrawal. The planner checks covered Marathi in both directions and cited safety retrieval, including an empty city result, a multi-city prompt and SOS routing. These used synthetic content and no model keys. The restore drill also read the two new tables. The HTTP probe passed healthy, offline, malformed, non-JSON, redirect and unhealthy responses.

## Reproduction

Use a clean test environment without developer credentials. [Browser checks](../../scripts/readiness-browser.mjs), [bookings](../../scripts/booking-test.mjs) and [dashboard](../../scripts/dashboard-test.mjs) require the local application and a disposable database. Set TEST_PASSPORT=1 only with the local issuer and wallet fixtures running. The dashboard suite invokes [exchange and evidence checks](../../scripts/workflows-check.mjs) and [planner checks](../../scripts/planner-check.mjs). Run the EVM and SPL suites in chains with npm run test:evm and npm run test:mint.

Run PG_BIN=/absolute/path/to/postgres/bin sh scripts/recovery-drill.sh from a disposable checkout with a clean environment. This creates a new isolated cluster, migrates it, records a marker, makes an offline copy, removes the marker in the original test cluster and restores the copy on loopback. The drill checks the schema and original marker before teardown. It is not a backup of any existing installation.

Run node scripts/check-parity.mjs --release before a release. A local implementation does not satisfy the Verified gate by itself.
