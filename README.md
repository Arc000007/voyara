# Voyara

Tourist safety, digital identity and travel management by Archit Bagad.

[Try the public demo](https://arc000007.github.io/voyara/) · [Interactive demo guide](portfolio/README.md) · [Architecture](docs/architecture/integration.md) · [Release checks](docs/audit/issue-49.md)

Try both roles with sample data. Book a stay, verify its local receipt and resolve a simulated incident. The demo runs entirely in the browser and keeps the full backend private.

The [local preview](docs/architecture/integration.md) includes traveller and admin dashboards, bookings, ticket exchange, itinerary planning, personal geofences and local blockchain receipts. Emergency coordination, e-FIR, checkout and settlement are simulations. No external responders, police or payment services are contacted.

[Roadmap](docs/roadmap.md) · [Feature coverage](docs/audit/feature-parity.md) · [Original audit](docs/audit/original-project-audit.md) · [Blockchain readiness](docs/audit/blockchain-readiness.md) · [Architecture](docs/architecture/system-design.md) · [Decisions](docs/decisions/README.md) · [Quality checks](CONTRIBUTING.md) · [Security](SECURITY.md)

## Local blockchain tests

The [Phase 11 workspace](chains/README.md) builds and exercises two Solidity contracts and three Anchor programs with disposable accounts. The web app runs independently. No wallet or paid RPC is required.

## Local setup
Use Node 22.18+ or 24.11+ and Docker Compose v2 or newer. Start your local container engine first. The first install and image pulls require internet access.

    npm ci
    npm run setup
    npm run services:up
    node scripts/identity.mjs
    npm run db:migrate
    npm run check
    npm start

Open http://127.0.0.1:3000 and run `npm run smoke` in another terminal. For editing, stop the production server and run `npm run dev`. Stop services with `npm run services:down`. This retains the PostgreSQL volume. Preserve .env with this volume. Setup never overwrites it.

## Development boundaries
PostgreSQL hosts separate voyara and identity databases on localhost port 5432. The app connects as voyara. The initial migration stores account references, roles and lifecycle status. Keycloak owns passwords. The local_operator bootstrap credential in .env is for the Keycloak console only. Use /login for traveller registration, verification and recovery. Follow the Mailpit links in the same browser and use 127.0.0.1 throughout. Passwords require at least 12 characters.

Use /admin/login for administrators. Run `node scripts/identity.mjs admin@voyara.test` once to provision a local account. Open the generated private .env.admin-* file for the temporary password, then enrol an authenticator and change the password. Remove the file after enrolment. Admin registration and email resets are disabled.

Use `node scripts/auth-test.mjs` with Chrome and all services running to exercise both portals with temporary accounts. The tests wait for a fresh TOTP interval. HTTP and loopback URLs are for development only. Sessions are database-backed and portal-specific. Signing into another portal replaces the browser session.

The local realm at http://127.0.0.1:8080/realms/voyara is imported on first startup. Existing realms are skipped. Mailpit at http://127.0.0.1:8025 captures development messages without outbound delivery. Use fictional data only. Never deploy the development Compose configuration.

## Design direction
Light by default with optional dark mode. Sign-in screens follow the device theme. The dashboards are minimal protected entry points.

Archived map source: Natural Earth via world-atlas (1:50m), see THIRD-PARTY.txt.

To run the landing page checks with a local Chrome installation, start the app and run `node scripts/preview.mjs`. Screenshots are ignored by Git.
Travel photos: Unsplash, https://unsplash.com/license. Source URLs are https://images.unsplash.com/photo- followed by the filename stem in public/travel.

## Dashboards
Use the signed-in Dashboard link to open your role’s workspace. Guest favourites remain on the device. Traveller favourites belong to the account. Trip dates are calendar dates and activity timestamps are displayed in India time. Contacts are private calling shortcuts. Support requests are for routine questions and allow one admin reply. Refresh to see changes made in another browser.

The operator workspace manages traveller access to Voyara only. Suspending or revoking sessions invalidates app cookies on the next protected request. It does not change the underlying Keycloak account. Activity history shows the most recent 100 operations. Use separate browser profiles to operate both roles simultaneously.

Run node scripts/dashboard-test.mjs against a disposable local database with the server running. It creates temporary session fixtures and removes their account records on exit. Run node scripts/auth-test.mjs independently for the real sign-in flows.

## Stays and reservations

Open /discover or choose a destination card. Directory entries link to the official [Aman Kyoto](https://www.aman.com/resorts/aman-kyoto), [Ritz Paris](https://www.ritzparis.com/), [Four Seasons Sayan](https://www.fourseasons.com/sayan/), [Hotel Marina Piccola](https://www.hotelmarinapiccola.com/en/) and [Hotel Pragser Wildsee](https://www.lagodibraies.com/en/) pages. These are references only. The photographs show destinations. There is no supplier feed, external dispatch, payment capture or partnership.

An admin can create an authorised local listing in Hotels, add individually numbered rooms with integer INR rates and publish it. A traveller can search Stays by destination, keyword, dates, capacity and nightly budget, review the total and reserve one room. The database holds inventory over half-open calendar dates. Charges are payable at the property outside the app. Dates use India time throughout this development build, even for international listings. Changes preserve the original nightly rate. Travellers can change or cancel confirmed reservations through the arrival date. Admins can cancel confirmed stays, check in during the stay and mark checked-in stays complete. Pausing rooms and archiving listings blocks new sales while retaining existing reservations.

Run node scripts/booking-test.mjs with services and the built app running. Temporary listings and users are isolated by random IDs and cleaned up. PostgreSQL needs the btree_gist extension for the overlap constraint. See [the proposed local AI assistant](docs/ai-roadmap.md).

## Voyara Intelligence
Run npm run setup, npm run services:up, npm run check and npm start. Open Intelligence from either dashboard. Local search is the default. pgvector runs in a separate local Postgres volume on 127.0.0.1:5434. Guides and public directory records are indexed lazily. No AI model weights are required.

For voluntary provider use, create free-only keys at [Groq](https://console.groq.com/keys) and [Google AI Studio](https://aistudio.google.com/apikey). Do not attach a billing account. Put GROQ_API_KEY and GEMINI_API_KEY in .env.local. Set VOYARA_FREE_TIERS_CONFIRMED=yes only after checking both plans. Restart Next.js. Never commit or share that file. The app cannot inspect your provider billing settings. Remove the flag or keys and restart to disable cloud use. Run node scripts/ai-test.mjs locally, or add --live to use the configured accounts on public guide questions.

Only submit public travel questions to hosted services. Your question can be sent to Google for retrieval and to the selected provider for generation. Keyword-based detection is a precaution, not a privacy guarantee. Select a saved chat to resume, start a new one or delete it. Each account retains up to 12 exchanges per thread. Chats expire after 30 inactive days and are purged on history listing. Detected sensitive requests and personal and operational queries are excluded. Up to three recent public exchanges with the same provider may be reused. Stay filters persist and availability is queried again. Personal trip lookups and operational summaries run in the app. Use Stay options for dates, party size and whole-stay budget. Review resulting drafts and room prices before submitting in Voyara. No tool performs a write to traveller records.

The local search path uses PostgreSQL full-text ranking. Gemini Embedding 2 adds 768-dimensional vectors. Cosine and lexical ranks are fused with reciprocal rank fusion. Destination and stay specialists hand their tool results to an itinerary editor using Groq GPT-OSS 20B or Gemini Flash-Lite. Admin Intelligence runs local retrieval, memory and date checks and shows recent scores and p95 latency. These tests do not assess factual accuracy of generated prose. The shared daily limit of 20 hosted questions is an application guard, not a billing guarantee. Provider failures fall back to local results. Metrics store mode, timings, tool names, hit counts and completed generation steps without prompt text.
