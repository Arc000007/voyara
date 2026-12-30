# Local acceptance and release boundaries

Tested [revision f664ca1](https://github.com/Arc000007/voyara/commit/f664ca15efef141ffc2834755ee27a285bb8238d) using the committed tree. The six issue descriptions call for synthetic fixtures and local services. The coverage register uses Implemented for a working local path. It reserves Verified for reviewed release evidence. Production approval and the release gate remain separate.

## Run record

Run `PG_BIN=/absolute/path/to/postgres/bin bash scripts/local-acceptance.sh --identity` on an isolated workstation with Node 22.18+, local PostgreSQL binaries, Chrome, Docker and the three cached test images listed below. The script tests committed files only. The final JSON summary reported localAcceptance passed, identity yes and liveProviders false. No original credentials, live provider accounts, real messages or personal data are needed.

| Check | Evidence and limits |
|---|---|
| [V02 · Verification](../../scripts/dashboard-test.mjs) | Camera frame, QR upload and typed code passed. A mismatched full receipt reference returned no confirmation. Matching the same code against the correct reference succeeded and replay failed. Audit events excluded the code and reference. Both legacy layouts were recognized locally with no request to the verification API. No static legacy ID can authorize admission. |
| [V17 · Historical safety](../../scripts/dashboard-test.mjs) | Two months, different totals, linked source, blank versus zero, duplicate rejection, city isolation and withdrawal passed. Historical observations never appeared as current alerts. The Pune file has no confirmed reuse grant. No rows were imported. |
| [V18 · Advisory review](../../scripts/planner-check.mjs) | File-based RSS and Atom, time filtering, urgency suggestions, reviewer reset and citation isolation passed. [GPS tests](../../scripts/dashboard-test.mjs) checked Paris coordinates, explicit confirmation, low-accuracy fallback and stale news. Supported centres are Pune, Kyoto and Paris within 15 km, subject to accuracy. No continuous feed or address-level geocoder is enabled. |
| [V21 · Safety assistance](../../scripts/planner-check.mjs) | Local retrieval, nine [evaluation cases](../../scripts/ai-test.mjs), five-language phrases and simulated translation passed. [Dashboard tests](../../scripts/dashboard-test.mjs) checked a private timeline, editing without filing, reporting independently of model services and a photo QR warning without displaying its contents. Photo checks cover quality and QR exposure only. They cannot infer an emergency. |
| [V25 · Operations](../../scripts/local-acceptance.sh) | [Inventory](../../scripts/inventory.mjs) found 626 app and 81 chain npm name/version pairs, 164 Rust lock entries and five image references. Run `npm run inventory --silent` for the list. Migration 0019 to 0022, rollback and reapplication passed. A stopped disposable database returned 503. After restart 20 requests succeeded with local p95 of 28 ms. This small sample is not a production load test. |
| [V26 · Regression](../../scripts/readiness-browser.mjs) | All 28 explicit method and path pairs on 24 routes had targeted assertions. [Local sign-in](../../scripts/auth-test.mjs) exercised traveller registration, inbox verification, reset, logout, role separation and administrator MFA. Booking concurrency, ownership, dashboard and offline tests passed. Route coverage does not imply every alternative failure case has been tested. |

The [runner](../../scripts/local-acceptance.sh) uses pgvector/pgvector:pg17. The optional [identity profile](../../scripts/identity-acceptance.sh) adds axllent/mailpit:v1.35.1 and quay.io/keycloak/keycloak:26.8.4 with an isolated network, a temporary bootstrap value and synthetic accounts. Keep ports 3000, 8025, 8080 and 8899 free. The wallet balance RPC is a fixture. EVM and standalone SPL tests ran locally. The separate Agave checks are recorded in [release evidence](release-evidence.md).

## Decisions before using live data

| Area | Owner input when needed | Engineering still responsible for |
|---|---|---|
| V02 | Only for historical admission, identify a trusted issuer, public verification mechanism, expiry and revocation rules. Otherwise keep the fresh Voyara proof requirement. | Verify the issuer integration and physical phone scanning. |
| V17 | Provide a public source and reuse terms for Pune, reporting period and how published areas map to the nine sectors. Supply only licensed aggregate counts if the source is private. | Validate, map and import approved counts. |
| V18 | For live coverage, list target cities, authorized feed URLs, reuse conditions, update interval and who reviews critical alerts. | Build scheduled ingestion and wider geocoding once scope is defined. |
| V21 | For more than privacy and quality checks, specify the photo task, consent and retention policy, allowed languages and human review process. Do not supply real incident photos. | Evaluate safe local inference and installed language packs before making accuracy claims. |
| V25 | For deployment, select a host and app and identity URLs, alert recipient, maximum downtime and acceptable data loss. | Configure and validate hosting, monitoring, restore and rollback. |
| V26 | Confirm supported devices and browsers, expected peak users and who accepts release risk. Arrange access to representative physical devices for final checks. | Complete device, accessibility, concurrency and failure testing and document remaining exceptions. |
