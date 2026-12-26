# Source audit and integration inventory

Archit Bagad · Tourist App `14f575c` · Voyara `c3a0c03`

Scope is static inspection. The [register](feature-parity.md) records all 112 tracked paths, the ten page selections from pages/index.tsx and supporting or alternate code. The source, dataset, configuration and binaries stay outside Voyara. A path reference does not prove a branch is reachable or a provider is active. No chain deployment, supplier contract, authority connection or credential validity was established.

## What the original interface opens

| Entry | Active component | Finding and migration obligation |
|---|---|---|
| V01 | DigitalIDPage | CreateIDModal writes personal fields to browser storage before confirming a Solana memo. A truncated Base64 value is used for the ID. Replace it with an issuer-controlled opaque reference. Keep history, expiry and transaction status. |
| V02 | VerifyIDPage | QRScanner decodes two payload shapes, while VerifyIDModal looks up local records. Cross-device verification needs an independent issuer. Treat legacy QR data as untrusted input. |
| V03 | SafeBookingEscrow | The interface expects string identifiers and timeout functions absent from StandaloneBookingEscrow. Reconcile the ABI, time rules and settlement authority before accepting deposits. |
| V04 | SolanaEmergencyAlertDashboard | GPS and optional photo analysis coexist with sample alerts, client-side administrator checks and simulated receipts. EmergencyAlertDashboard is an alternative. Require operator authorization and delivery evidence. |
| V05 | PlacesNearMe | Browser location and Overpass nodes support categories, nearby results and distance. Validate service coverage and attribution. Handle denied location and stale results. |
| V06 | SimpleTemporaryAccessNFT | Component state represents demo passes. The alternate minting utility includes randomized verification. Require deterministic entitlement checks, independently verified mint events and checkpoint tests. |
| V07 | EfirPage | An Anchor client coexists with sample complaints. Private case data must remain outside shared ledgers. Separate internal case handling from official filing. |
| V08 | SimpleBookingPage | Six fixed properties, a placeholder payee and React state drive the booking demo. Restore special requests and wallet settlement on top of persistent Voyara inventory. |
| V09 | RealSolanaPlatform | Sample inventory, self-directed transfers and a simulated sale do not establish ownership transfer. Exercise independent buyer, seller, vendor and cancelled-booking cases. |
| V10 | GeoFencingPage | Location news and a mock heatmap are reachable. No full boundary event pipeline was established. Verify entry and exit behavior separately from article classification. |

## Other code paths and dependencies

- V11–V16 cover Phantom, Solflare, EVM wallets, the TRAVEL test utility, city search, vendor administration, booking forms and history, cancellation policies, dispute evidence, Pinata and public metadata, alternate trading interfaces and pool analytics. Preserve behavior through shared services instead of copying duplicate pages.
- V17–V19 cover the Pune worksheet, Leaflet-style heatmap, reverse geocoding, news retrieval and Socket.IO. The worksheet has 151 worksheet rows, with no verified active import. Review licensing, field meanings, date quality, aggregation and geographic precision first. The Next handler, JavaScript server and TypeScript server diverge. Establish one event schema before migrating consumers.
- V20–V21 cover the embedded voice widget and optional emergency image classification. Require separate consent per data purpose. Never forward historical transcripts, identity documents or precise location automatically.
- V22–V26 cover navigation, roles, supplier search, packaging and tests. OpenTripMap, GeoNames, Amadeus and Booking-related adapters need individual capability checks. Static export cannot provide a live API on its own. Keep the dynamic server and add health checks for each dependency.

## Priority debt

1. Exclude original keys, wallet material, direct personal identifiers and client-side administrator checks. The owner should revoke any previously exposed credentials privately.
2. Block misleading safety, payment, token or official complaint success states. Make failures recoverable and test duplicate delivery.
3. Correct program manifests, address selection and client bindings in isolated local environments. Review the [blockchain plan](blockchain-readiness.md).
4. Consolidate adapters, remove sample fallbacks from live paths and record verifiable outcomes in the register. Never transfer a production dataset for a test.
