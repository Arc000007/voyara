# Voyara release handoff

[Local acceptance at f664ca1](local-acceptance.md), migrations through 0022. The local acceptance runs use synthetic data only. No live service is authorized by these checks. Never submit API keys, private keys, login links, real QR codes, raw incident data or original credentials with a review.

| Group | Local result | Decision or resource still needed |
|---|---|---|
| V02 digital ID | Simulated camera, image, expiry and replay checks passed. Unknown codes remain rejected. | Both field layouts are recognized locally. An authorized issuer mapping, validity and revocation rules are required before any historical ID can confer access. Test permission grant, denial, scan and retry on a phone. |
| V04 emergency desk | Assigned browser delivery, separate acknowledgement, escalation, location removal and resolution passed. | Name an authorized receiving organization, its test endpoint and acknowledgement rules before any external SOS or police handoff. Agree retention and deletion periods. |
| V06 access NFTs | Local ERC-721 and SPL checks passed, including atomic rollback, retry and separate records. | Combined Anchor and token issuance passed in LiteSVM. The isolated Agave run also passed all three program bytecode and local receipt checks. No funded wallet needed. |
| V08 reservations | Managed inventory, concurrent reservations, stale and future quote rejection on amendment and the booking lifecycle passed. | Confirm whether local reservations suffice. Real fulfillment needs an authorized supplier test account and cancellation terms. |
| V13 vendors | Wallet replacement, same-address reconnection and fresh review passed. Pre-0020 approvals require a fresh payee review. | Define reviewer responsibilities and acceptable vendor evidence. Confirm sandbox network and refund policy before payment integration. No live transfers. |
| V15 metadata | Published content resolves via a local CID path. Private evidence is excluded. | Approve fields and permanence before any public pinning. External IPFS availability and independent retrieval still need testing. |
| V17 heatmap | Separate monthly sector grids, missing versus zero counts, source and reuse links, city isolation, duplicate rejection and withdrawal passed. | Provide licensed, de-identified Pune data, time range, source, field definitions and permitted use. |
| V18 news | Local RSS and Atom selection, topic and urgency suggestions, review and city filtering passed on fixtures. | Identify approved sources, supported cities, attribution and refresh rules. Wider reverse geocoding and live ingestion remain open. |
| V20 voice | Simulated dictation, consent and fallback passed. | Choose target languages. Test microphone, denial, stop, offline language packs and transcript clearing on intended devices. |
| V21 safety intelligence | Cited local safety retrieval, SOS routing, drafts and five-language phrase translation exercised. Photo checks assess quality and flag visible QR codes. Installed browser translation and fallback used a simulated engine in tests. | Approve data handling, languages and evaluation examples before any external inference. Semantic image interpretation, broader translation and model evaluation remain open. |
| V22 navigation | Keyboard, menu, two themes, reduced motion, responsive help and offline browser checks passed. | Test installation, keyboard and screen readers on target iOS and Android devices. |
| V24 sources | Directory mapping, mismatches, duplicates, staff observations, expiry, exact search matching and withdrawal passed. | Provide authorized supplier schema, stable property IDs, price validity and stock refresh terms for live availability. |
| V25 operations | Upgrade from 0019 to 0022, offline rollback and reapplication passed. Origin validation and local readiness fault tests passed. | Choose deployment and identity hostnames, recovery time, acceptable data loss and alert owner. Local Keycloak sign-in, MFA, Mailpit verification and reset passed. Production hosting, failover and external mail remain untested. |
| V26 regression | The integrated suite passed after the origin changes. All 28 explicit methods across 24 routes had targeted assertions. Dashboard, planner, booking, QR, mobile and failure checks passed. | Engineering must complete integration, accessibility, load and failure checks before release. |

## Deployment configuration

For local use, defaults remain loopback ports 3000 and 8080. For deployment set VOYARA_ORIGIN and VOYARA_IDENTITY_ORIGIN to canonical HTTPS origins without paths or trailing slashes. Register the application origin plus /auth/callback and the logout destination / in each realm for voyara-web. Configure these through the deployment environment. Never commit real secrets.

Run node scripts/origins-test.mjs with Node 22.18 or later. Follow [the isolated checks](release-evidence.md) and confirm every assertion passes. The route inventory checks specific responses and cannot certify entire workflows. Run node scripts/check-parity.mjs --release as the final gate. Keep release blocked until independent evidence exists for all groups.
