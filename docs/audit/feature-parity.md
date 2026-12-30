# Tourist App feature coverage

Source snapshot `14f575c` compared with Voyara `c3a0c03`. The first ten rows follow the original navigation order. Additional rows cover alternate implementations, supporting services and operational capabilities. Source presence is not proof of live behavior.

See the [tested revision and local acceptance criteria](local-acceptance.md) and [production dependencies](production-handoff.md).

Missing means no equivalent workflow. Partial means some underlying functions exist. Implemented requires a complete path. Verified requires a linked test report including negative cases. Keep IDs stable and track evidence for each promotion. A phase number identifies the implementation owner. Supporting work may span other phases.

| ID | Phase | State | Workflow | Required behavior and checks | Evidence |
|---|---|---|---|---|---|
| V01 | 13 | Implemented | [Time-limited digital ID](https://github.com/Arc000007/voyara/issues/24) | Issue and list a visit-bound credential with destination, contact, validity, wallet receipt, copy, QR and explorer view. Reject unconfirmed issuance and verify expiry, renewal and revocation across devices. | [Local passport workflow](../architecture/visit-passports.md) · [Dashboard tests](../../scripts/dashboard-test.mjs) |
| V02 | 14 | Implemented | [Verify digital ID](https://github.com/Arc000007/voyara/issues/25) | Support camera, image, text, manual lookup and both legacy QR shapes. Reject forged, replayed, expired and revoked presentations. Display minimal data and audit authorized checks. | [Single-use checks](../architecture/visit-passports.md) · Both legacy shapes detected. Trusted migration and hardware camera validation pending. [Local tests and limits](local-acceptance.md) |
| V03 | 23 | Implemented | [Safe booking escrow](https://github.com/Arc000007/voyara/issues/26) | On a local EVM verify deposit, reference lookup, timer, timeout, check-in, release, full and penalty refunds and split settlements. Verify contract events against reservation state. | [Escrow replay and contract checks](../architecture/escrow.md) [Release checks](release-evidence.md) |
| V04 | 19 | Implemented | [Emergency alert system](https://github.com/Arc000007/voyara/issues/27) | Test panic, zone and anomaly incidents, location opt-in and stop, trusted contacts, optional photos, operator assignment, acknowledgement, escalation, resolution, deletion policy, statistics and redacted export. Distinguish queued, failed and delivered. | [Local incident desk](../architecture/help-desk.md) [Release checks](release-evidence.md) |
| V05 | 16 | Implemented | [Places near me](https://github.com/Arc000007/voyara/issues/28) | Test GPS, manual fallback, retry, radius, map markers, distance and filters for heritage, attractions, museums, lodging, food, retail, leisure and essential services. Check unavailable and stale results. | [Nearby checks and limits](../architecture/nearby.md) |
| V06 | 15 | Implemented | [Temporary access NFTs](https://github.com/Arc000007/voyara/issues/29) | Test authorized issue, zone, holder, metadata update, remaining validity, checkpoint checks, expiry, revocation and non-transferability. Prove token creation separately from access record creation. | [Local ERC-721 lifecycle](../../chains/tests/evm.mjs) · [Multi-zone checkpoints](../architecture/visit-passports.md) · [SPL mint](../../chains/tests/mint.mjs) · [Combined Anchor and SPL run](../../chains/tests/solana.mjs) passed in LiteSVM. Agave passed bytecode and receipt checks. [Release checks](release-evidence.md) |
| V07 | 20 | Implemented | [Complaint registration and e-FIR](https://github.com/Arc000007/voyara/issues/30) | Support safety, service, infrastructure, environment and other complaints, four priorities, location, contact, evidence, reference, assignment, comments, escalation, rejection, closure and receipt. Never imply official filing without acknowledgement. | [Registry and receipt checks](../architecture/complaints.md) |
| V08 | 22 | Implemented | [Book hotels](https://github.com/Arc000007/voyara/issues/31) | Keep database inventory and add amenities, photos, city search, guest counts, dates, requests, cancellation rules, INR and test SOL quotes, verified payee, confirmation and immutable receipts. Recheck concurrent stock. | [Managed stays and checks](../architecture/inventory.md) [Release checks](release-evidence.md) |
| V09 | 25 | Implemented | [Manage bookings and tickets](https://github.com/Arc000007/voyara/issues/32) | Preserve amendment, cancellation, check-in and completion. Test conversion, ticket purchase, listing, withdrawal, authorized resale, ownership history, expiry and inventory reconciliation across two accounts. | [Integration checks and limitations](../architecture/integration.md) [Release checks](release-evidence.md) |
| V10 | 17 | Implemented | [Geofencing and alerts](https://github.com/Arc000007/voyara/issues/33) | Test GPS and manual city, radius and polygon entry, exit, dwell, boundary noise, severity, acknowledgement, permission loss, offline recovery and alert expiry. Mark monitoring unavailable when stopped. | [Personal zone checks](../architecture/geofencing.md) |
| V11 | 12 | Implemented | [Wallet connections](https://github.com/Arc000007/voyara/issues/34) | Support Phantom, Solflare and EVM wallets, account binding, balance, disconnect, reconnect, wrong network and cancellation. Never ask for a recovery phrase or server-side wallet key. | [Wallet tests and limitations](../architecture/wallets.md) |
| V12 | 11 | Implemented | [Blockchain development workspace](https://github.com/Arc000007/voyara/issues/35) | Rebuild all three Anchor programs and both Solidity contracts with matching bindings. Validate local network IDs, deployment receipts and event replay. Reject placeholder IDs and unknown recipients. | [Local suite](../../chains/README.md) · [EVM](../../chains/tests/evm.mjs) · [LiteSVM](../../chains/tests/solana.mjs) · [Agave](../../chains/tests/validator.mjs) |
| V13 | 21 | Implemented | [Vendor registry](https://github.com/Arc000007/voyara/issues/36) | Register vendors and review identity, metadata, verification, suspension, reputation, search and administrator history. Prevent unverified settlement. | [Vendor review checks](../architecture/vendors.md) [Release checks](release-evidence.md) |
| V14 | 24 | Implemented | [Disputes and evidence](https://github.com/Arc000007/voyara/issues/37) | Allow authorized parties to open and follow cases, add protected evidence, review policy snapshots and resolve once with balanced settlement. Test evidence retention and access. | [Integration checks and limitations](../architecture/integration.md) [Release checks](release-evidence.md) |
| V15 | 24 | Implemented | [IPFS and document handling](https://github.com/Arc000007/voyara/issues/38) | Support public vendor, property, room and policy metadata references with integrity and gateway checks. Keep photographs, complaint files and dispute evidence private. Test missing and unavailable objects. | [Integration checks and limitations](../architecture/integration.md) [Release checks](release-evidence.md) |
| V16 | 25 | Implemented | [Marketplace analytics and test assets](https://github.com/Arc000007/voyara/issues/39) | Retain TRAVEL test asset utilities, simulated pools, favorites, sorting, liquidity, volume, fees, APR, balance changes, notifications, analytics and leaderboard. Separate synthetic activity from measured data. | [Integration checks and limitations](../architecture/integration.md) [Release checks](release-evidence.md) |
| V17 | 18 | Implemented | [Crime heatmap and advisories](https://github.com/Arc000007/voyara/issues/40) | Review provenance and permitted use of the Pune workbook before ingestion. Test aggregate map, time filters, legend, source, coverage and freshness. Never mix mock points into live views. | [Local safety checks and limits](../architecture/local-safety.md) [Local tests and limits](local-acceptance.md) |
| V18 | 18 | Implemented | [Location news and classification](https://github.com/Arc000007/voyara/issues/41) | Test reverse geocoding, city fallback with user confirmation, time filtering, classification, critical alert extraction and source links. Treat missing or stale news as unknown. | [Local safety checks and limits](../architecture/local-safety.md) [Local tests and limits](local-acceptance.md) [Regression matrix](release-evidence.md#local-regression-coverage-at-baa0f72) |
| V19 | 30 | Implemented | [Real-time alert transport](https://github.com/Arc000007/voyara/issues/42) | Test initial alerts, location subscription, new incident events, expiry, disconnect, retry, deduplication and access isolation. Verify acknowledgements and supported notification channels. | [Integration checks and limitations](../architecture/integration.md) [Release checks](release-evidence.md) |
| V20 | 29 | Implemented | [Voice assistant](https://github.com/Arc000007/voyara/issues/43) | Check explicit consent, microphone controls, start and end call, transcript, language choice, retention and text fallback. Do not load a legacy widget or reuse its account. | [Integration checks and limitations](../architecture/integration.md) [Release checks](release-evidence.md) |
| V21 | 28 | Implemented | [Safety intelligence](https://github.com/Arc000007/voyara/issues/44) | Keep cited travel search, memory and evaluation. Test evidence-based advisory retrieval, incident summaries, opt-in photo analysis, translation and complaint drafts. SOS must work independently of inference. | [Integration checks and limitations](../architecture/integration.md) [Local tests and limits](local-acceptance.md) [Regression matrix](release-evidence.md#local-regression-coverage-at-baa0f72) |
| V22 | 09 | Implemented | [Navigation and appearance](https://github.com/Arc000007/voyara/issues/45) | Cover all ten entries on mobile and desktop. Verify sidebar, home, about, contact, working discovery and help links, themes, focus, motion preferences and persistent access to safety controls. | [Release checks](release-evidence.md) |
| V23 | 10 | Implemented | [Roles and identity administration](https://github.com/Arc000007/voyara/issues/46) | Extend traveller and admin roles with verifier, issuer, vendor, operator, officer and read-only auditor permissions. Check access boundaries and account lifecycle. | [Access boundaries and tests](../architecture/account-access.md) [Release checks](release-evidence.md) |
| V24 | 22 | Implemented | [Hotel data sources](https://github.com/Arc000007/voyara/issues/47) | Separate directory results, property metadata, supplier availability and local test inventory. Validate provider mapping, freshness, duplicate handling and price provenance. Do not manufacture live prices. | [Inventory provenance](../architecture/inventory.md) [Release checks](release-evidence.md) |
| V25 | 35 | Implemented | [Operations and deployment](https://github.com/Arc000007/voyara/issues/48) | Consolidate duplicate news servers, health checks, scripts, Docker profiles and dynamic routes. Verify migration, rollback, backup restoration, dependency inventory and monitoring. | [Integration checks and limitations](../architecture/integration.md) [Local tests and limits](local-acceptance.md) |
| V26 | 33 | Implemented | [Regression and release evidence](https://github.com/Arc000007/voyara/issues/49) | Cover every route and alternative workflow with synthetic fixtures. Run account isolation, workflow, contract, browser and failure tests. Capture versioned results without personal data. | [Integration checks and limitations](../architecture/integration.md) [Local tests and limits](local-acceptance.md) [Regression matrix](release-evidence.md#local-regression-coverage-at-baa0f72) [Issue 49 checks](issue-49.md) |

## Original file register

These are path references only. Original configuration, binaries, datasets, account identifiers and source contents are excluded. Some files span multiple workflows. Development infrastructure and packaging fall under V25. Keep the original history independent.

| Original path | Coverage |
|---|---|
| `.dockerignore` | V25 |
| `.gitignore` | V25 |
| `.npmrc` | V25 |
| `Anchor.toml` | V12 |
| `Cargo.toml` | V12 |
| `DEPLOYMENT_GUIDE.md` | V25 |
| `DOCKER_README.md` | V25 |
| `Dockerfile` | V25 |
| `Dockerfile.dev` | V25 |
| `GEO_FENCING_README.md` | V10 |
| `INSTALLATION_GUIDE.md` | V25 |
| `NFT_IMPLEMENTATION_GUIDE.md` | V06 |
| `README.md` | V25 |
| `REAL_PLATFORM_README.md` | V16 |
| `TEMPORARY_ACCESS_NFT_README.md` | V06 |
| `Women crime dataset-Pune city.xlsx` | V17 |
| `contracts/SimpleVendorRegistry.sol` | V13 |
| `contracts/StandaloneBookingEscrow.sol` | V03 |
| `docker-compose.yml` | V25 |
| `docker-scripts.sh` | V25 |
| `hardhat.config.ts` | V12 |
| `jest.config.cjs` | V26 |
| `jest.setup.ts` | V26 |
| `next-env.d.ts` | V25 |
| `next.config.js` | V25 |
| `next.config.prod.js` | V25 |
| `package-lock.json` | V25 |
| `package.json` | V25 |
| `pages/_app.tsx` | V22 |
| `pages/api/health.js` | V25 |
| `pages/api/news.js` | V18 |
| `pages/index.tsx` | V20, V22, V01, V02, V03, V04, V05, V06, V07, V08, V09, V10 |
| `postcss.config.js` | V22 |
| `programs/efir/src/lib.rs` | V07 |
| `programs/emergency-alert/src/lib.rs` | V04 |
| `programs/temporary-access-nft/Cargo.toml` | V06, V12 |
| `programs/temporary-access-nft/src/lib.rs` | V06 |
| `rustup-init.exe` | V25 |
| `scripts/deploy-devnet.js` | V25 |
| `scripts/deploy-solana.ts` | V12 |
| `scripts/deploy-standalone.ts` | V12 |
| `scripts/deploy-temporary-access-nft.ts` | V06 |
| `scripts/get-travel-tokens.ts` | V16 |
| `scripts/sample-usage.ts` | V12 |
| `server/README.md` | V25 |
| `server/index.js` | V19 |
| `server/index.ts` | V19 |
| `server/routes/news.ts` | V18 |
| `server/services/geocodingService.ts` | V18 |
| `server/services/newsClassifier.ts` | V18 |
| `server/services/newsService.ts` | V18 |
| `server/websocket.ts` | V19 |
| `solana-deployment.json` | V12 |
| `src/components/FloatingParticles.tsx` | V22 |
| `src/components/Footer.tsx` | V22 |
| `src/components/Header.tsx` | V22 |
| `src/components/Hero.tsx` | V22 |
| `src/components/Sidebar.tsx` | V22 |
| `src/components/SolutionsGrid.tsx` | V22 |
| `src/components/digital-ids/CreateIDModal.tsx` | V01 |
| `src/components/digital-ids/CrimeHeatmap.tsx` | V17 |
| `src/components/digital-ids/DigitalIDList.tsx` | V01 |
| `src/components/digital-ids/DigitalIDPage.tsx` | V01 |
| `src/components/digital-ids/EfirPage.tsx` | V07 |
| `src/components/digital-ids/EmergencyAlertDashboard.tsx` | V04 |
| `src/components/digital-ids/GeminiApiKeyGuide.tsx` | V04 |
| `src/components/digital-ids/GeoFencingPage.tsx` | V10 |
| `src/components/digital-ids/PlacesNearMe.tsx` | V05 |
| `src/components/digital-ids/QRScanner.tsx` | V02 |
| `src/components/digital-ids/SafeBookingEscrow.tsx` | V03 |
| `src/components/digital-ids/SimpleTemporaryAccessNFT.tsx` | V06 |
| `src/components/digital-ids/SolanaEmergencyAlertDashboard.tsx` | V04, V21 |
| `src/components/digital-ids/TemporaryAccessNFT.tsx` | V06 |
| `src/components/digital-ids/VerificationResult.tsx` | V02 |
| `src/components/digital-ids/VerifyIDModal.tsx` | V02 |
| `src/components/digital-ids/VerifyIDPage.tsx` | V02 |
| `src/components/digital-ids/WalletConnect.tsx` | V11 |
| `src/components/digital-ids/WalletProvider.tsx` | V11 |
| `src/components/hotel-booking/AdminDashboard.tsx` | V13, V23 |
| `src/components/hotel-booking/BookingContext.tsx` | V08, V16 |
| `src/components/hotel-booking/BookingForm.tsx` | V08 |
| `src/components/hotel-booking/BookingHistory.tsx` | V09 |
| `src/components/hotel-booking/CityHotelSearch.tsx` | V24 |
| `src/components/hotel-booking/CreativeAnalytics.tsx` | V16 |
| `src/components/hotel-booking/DisputeCenter.tsx` | V14 |
| `src/components/hotel-booking/HotelBookingPage.tsx` | V08 |
| `src/components/hotel-booking/Leaderboard.tsx` | V16 |
| `src/components/hotel-booking/LiquidityPool.tsx` | V16 |
| `src/components/hotel-booking/ManageBookingPage.tsx` | V08, V09 |
| `src/components/hotel-booking/ModernBookingPage.tsx` | V08 |
| `src/components/hotel-booking/RaydiumStylePool.tsx` | V16 |
| `src/components/hotel-booking/RaydiumTablePool.tsx` | V16 |
| `src/components/hotel-booking/RealBookingPlatform.tsx` | V09 |
| `src/components/hotel-booking/RealSolanaPlatform.tsx` | V09, V16 |
| `src/components/hotel-booking/SimpleBookingPage.tsx` | V08 |
| `src/components/hotel-booking/SimpleBuyButton.tsx` | V09 |
| `src/components/hotel-booking/SimpleWalletConnection.tsx` | V11 |
| `src/components/hotel-booking/TicketPurchase.tsx` | V09 |
| `src/components/hotel-booking/VendorList.tsx` | V13 |
| `src/components/hotel-booking/WalletTest.tsx` | V11 |
| `src/pages/nft-test.tsx` | V06 |
| `src/utils/contracts.ts` | V12 |
| `src/utils/efirOnChainService.ts` | V07 |
| `src/utils/geolocationService.ts` | V05 |
| `src/utils/hotelApi.ts` | V24 |
| `src/utils/ipfs.ts` | V15 |
| `src/utils/onChainMinting.ts` | V06 |
| `start-dev.js` | V25 |
| `styles/globals.css` | V22 |
| `styles/variables.css` | V22 |
| `tailwind.config.ts` | V22 |
| `tsconfig.json` | V25 |
