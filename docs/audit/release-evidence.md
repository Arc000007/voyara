# Local release evidence for the local workflow review

See [the latest six-workflow acceptance report](local-acceptance.md) and [the 14-group handoff](production-handoff.md) for the latest test boundaries.

## Follow-up to ff4ae73

A clean production build served the integrated Chrome checks with a disposable PostgreSQL database. All 24 explicit routes passed targeted assertions. The browser suite also checked that unsupported manual QR content stays local, tracker-tagged duplicates do not inflate crime counts, and the planner summary excludes other cities and expired reports. Hotel tests covered a reconnected wallet, a fresh review, stale and future prices on amendments, and unchanged booking length after denial. The cold restore verified the enrollment, CID and delivery columns.

Anvil passed issuance, renewal, revocation, zone and escrow tests. LiteSVM passed an intentionally failed SPL issue with no residual mint or token account, successful retry, duplicate refusal and independent issuance. The shared account decoder checks the token program, holder, mint, supply, frozen state and removed authorities. Anza platform tools v1.59 built all three locked Anchor programs. Combined Anchor and SPL issuance passed in LiteSVM. Receipt and replay counts were four for the temporary pass, three for emergency alerts and five for e-FIR. After Docker recovery, isolated Agave v2.2.20 verified all three deployed programs against compiled bytecode and confirmed the three transactions. The access-pass test checked mint supply, holder, frozen state and removed authorities. No external performance, legal or production claims follow from these tests.

Scope: synthetic accounts and reservations in a disposable PostgreSQL cluster, Chrome, private Anvil chain 31337 and LiteSVM. No live credentials, agency delivery, supplier booking or financial settlement. The release gate stays closed until the remaining checks are reviewed.

| Group | Exercised in this revision | Remaining release evidence |
|---|---|---|
| V02 | Camera frame from a synthetic stream, image upload, single-use challenge, expiry and replay denial | Both original field layouts are recognized and denied locally. Issuer trust, revocation policy and physical camera checks remain open. Unknown codes fail closed. |
| V03 | Completed-stay reconciliation, disputed 60/40 settlement, deadlines and refund branches on Anvil | Production wallet authorization and durable chain reconciliation are outside this local simulation. |
| V04 | Queued incidents, local desk delivery, escalation, acknowledgement, private images and location removal | External responder authorization and independently confirmed delivery. |
| V06 | EVM lifecycle, standalone SPL and combined Anchor plus SPL in LiteSVM | Agave bytecode and receipt checks passed. Production trust relationships remain open. |
| V08 | Photo, local quote, reservation concurrency and immutable original terms | A wallet link has been checked locally. External fulfillment and payout remain disabled. |
| V09 | Withdrawal, stale offer rejection, purchase, resale, ownership, expiry and inventory | [Exchange details](../architecture/market.md). Credits are synthetic. |
| V13 | Vendor review, enforcement on suspension and denial of suspended escrow replays | Reviewed wallet changes tested. External identity and settlement remain pending. |
| V14 | Access denial, evidence expiry, balanced final decision and replay against a reviewed booking | Real settlement remains disabled. |
| V15 | Local CID gateway, missing object and stale CID rejection, private images | No public gateway or pinning configured. |
| V16 | Test wallet, pool positions, stale offers, fees, resale, volume and pool ranking | Hypothetical annualized fees are not earned yield. |
| V17 | Sector counts, time bands, colour legend and no-data handling | Required permission and provenance for the Pune workbook remain unknown. |
| V18 | Confirmed city selection, topic classification, critical flags, source links, expiry | Local RSS and Atom drafts passed. USGS refresh requires admin review. Fifteen centres, no scheduled ingestion. |
| V19 | Isolated in-app updates, city selection, retry after failure, deduplicated reads and age limits | Polling only. No operating-system push. |
| V20 | [Voice controls and fallback](../architecture/assistant-checks.md) | Physical microphone and installed language packs. |
| V21 | Consent-based on-device scene and quality checks, itinerary advisory isolation, incident drafts, phrase translation | No field accuracy or external model evaluation. Offline translation needs physical device validation. |
| V22 | [Navigation, keyboard access and mobile recovery](../architecture/navigation.md) | Screen reader and physical device review. |
| V23 | Six duty assignments, access boundaries, end-session, suspension, reactivation and erasure | Production identity-provider validation. |
| V24 | Local stock and directory separation, quote provenance | Local directory mapping and duplicate checks passed. No live supplier contract. |
| V25 | Readiness checks application tables. All 22 migrations applied. Isolated upgrade, rollback to 0019 and reapplication passed. | No live monitoring, production upgrade or failover performed. |
| V26 | Browser, account isolation, offline recovery, chain and concurrency suites | External integrations, performance budgets and complete release matrix remain unverified. |

## Extended local acceptance

The directory workflow exercised guest count isolation, sold-out updates, stale and future rejection, duplicate refusal and removal. Historical safety tests covered absent versus zero cells, city changes, authorization, invalid input, duplicate publication and withdrawal. The planner checks covered Marathi in both directions and cited safety retrieval, including an empty city result, a multi-city prompt and SOS routing. These used synthetic content and no model keys. The restore drill also read the two new tables. The HTTP probe passed healthy, offline, malformed, non-JSON, redirect and unhealthy responses.

## Follow-up to 96f584a

The dashboard checks exercised two historical ID envelopes without submitting the payload, malformed input, RSS and Atom drafts, rejected document type declarations, incident chronology and translation with a simulated browser engine. The local pgvector suite passed nine guide, context and citation checks using synthetic sessions and no external inference. No original workbook records were ingested.

## Reproduction

From the repository root run `PG_BIN=/absolute/path/to/postgres/bin bash scripts/local-acceptance.sh` with Node 22.18+, Chrome, a local Docker engine and the pgvector/pgvector:pg17 image already cached. Use a free loopback port 8899 for the synthetic wallet balance fixture. The command archives HEAD into a private temporary checkout, installs locked dependencies, runs local chain checks, rehearses upgrade and recovery, starts isolated data stores, builds the app and exercises the browser suites. Keep this on a trusted workstation. The temporary stores accept local test connections without a password. The separate Agave and Anchor checks use the [chain instructions](../../chains/README.md). Use --identity for the local Keycloak and Mailpit tests. Hosted identity and live providers are excluded.

Use a clean test environment without developer credentials. [Browser checks](../../scripts/readiness-browser.mjs), [bookings](../../scripts/booking-test.mjs) and [dashboard](../../scripts/dashboard-test.mjs) require the local application and a disposable database. Set TEST_PASSPORT=1 only with the local issuer and wallet fixtures running. The dashboard suite invokes [exchange and evidence checks](../../scripts/workflows-check.mjs) and [planner checks](../../scripts/planner-check.mjs). Run the EVM and SPL suites in chains with npm run test:evm and npm run test:mint.

Run PG_BIN=/absolute/path/to/postgres/bin sh scripts/recovery-drill.sh from a disposable checkout with a clean environment. This creates a new isolated cluster, applies the first 19 migrations, records a marker, makes an offline copy, upgrades, removes the marker, rolls back to the copy and upgrades again on loopback. The drill checks the schema and original marker before teardown. It is not a backup of any existing installation.

Run node scripts/check-parity.mjs --release before a release. A local implementation does not satisfy the Verified gate by itself.

## Local regression coverage at baa0f72

[Application and suite revision](https://github.com/Arc000007/voyara/commit/baa0f729a9372612bd2a25cb2bab1e75a917c27e). Run the [isolated suite](../../scripts/local-acceptance.sh) with `--identity`. The simulator listens on loopback port 8899. Run one suite at a time. If any child process exits, discard the run and check for port conflicts before retrying. Do not stop unrelated services.

| Coverage IDs | Local checks and alternate cases | Evidence |
|---|---|---|
| V01, V02, V06, V12 | Visit renewal, duplicate denial, QR and typed proof, expiry, revocation, supply and rollback | [Dashboard](../../scripts/dashboard-test.mjs), [mint](../../chains/tests/mint.mjs) |
| V03, V08, V09, V13, V14, V16, V24 | Availability conflicts, local directory, cancellation, suspension, dispute isolation, escrow replay, resale and fees | [Booking](../../scripts/booking-test.mjs), [exchange](../../scripts/workflows-check.mjs), [contracts](../../chains/tests/evm.mjs) |
| V04, V07, V15, V19 | Offline retry, owner-only image attachment, dispatch, e-FIR handoff, mismatch and terminal state | [Dashboard](../../scripts/dashboard-test.mjs) |
| V05, V10, V17, V18 | GPS fallback, zone noise, permission loss, manual confirmation, history, feed failure, rejection and expiry | [Dashboard](../../scripts/dashboard-test.mjs), [planner](../../scripts/planner-check.mjs) |
| V11 | Account changes, role isolation, replay and reconnect | [Wallets](../../scripts/wallet-test.mjs) |
| V20, V21 | Local retrieval, follow-ups, citation isolation, voice consent, translation fallback, image quality, model abstention and unavailable weights | [Planner](../../scripts/planner-check.mjs), [evaluation](../../scripts/ai-test.mjs) |
| V22, V23 | Public keyboard navigation, theme persistence, role separation, local verification and reset | [Browser](../../scripts/readiness-browser.mjs), [identity](../../scripts/auth-test.mjs) |
| V25, V26 | Schema restore, outage and recovery, explicit method and route assertions | [Recovery](../../scripts/recovery-drill.sh), [route inventory](../../scripts/release-matrix.mjs), [assertions](../../scripts/readiness-browser.mjs) |

An additional isolated browser check supplied controlled logits for each class and a tie. The worker returned the four corresponding labels and abstained on the tie. Seven generated textures produced inconclusive results with the actual model. These probes test output handling. They cannot estimate real-world accuracy.

This matrix covers local paths. Route assertions do not measure every state combination. Physical devices, independent accessibility review, live providers, production concurrency targets and emergency classification accuracy remain outside this evidence.
