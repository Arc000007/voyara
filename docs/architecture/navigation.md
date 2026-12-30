# Dashboard navigation and recovery

The Help shortcut stays above the desktop sidebar scroll area and in the sticky mobile header. On short landscape screens it moves to a fixed corner. It opens the local desk only. It never sends an alert. Dashboard keyboard users can focus Skip to content and press Enter to move to the main region. Keyboard focus remains visible inside the scrollable tabs.

Run `node scripts/readiness-browser.mjs` against an isolated production build on loopback. Set PREVIEW_ORIGIN to the local app address. The test checks browser response headers, the database health endpoint, install manifest, icons and the static offline recovery page. Only a disposable PostgreSQL database using the test harness's loopback connection format enables the synthetic traveller checks. Those cover navigation targets, keyboard focus and the help shortcut after scrolling at 1366, 390 and 320 pixels. The script removes the fixture. The dashboard test reports a skip when the local database guard is absent.

The offline page cannot submit reports or show current alerts. It contains no account content. Existing authentication, API, payment and form submissions bypass the offline fallback. Mobile installation and screen reader behavior still require physical device testing.

## Public routes and evidence

About and Contact are landing-page anchors. Guests reach traveller sign-in from Contact. Signed-in users and administrators go directly to their role's support section. The links do not transmit messages automatically. Discover stays opens the public directory or redirects signed-in travellers to their own dashboard.

The browser check exercises keyboard skip, mobile menu focus and Escape, reduced motion, both themes with persistence after reload, public navigation, both sign-in destinations, service-worker fallback and supported authenticated checks. It prints a per-run JSON summary using `scripts/release-matrix.mjs`. An entry in `checked` records a targeted assertion on that route. It makes no claim about other actions, HTTP methods or workflows. The list covers explicit App Router pages and request handlers. Static assets and metadata endpoints are checked separately. Running the matrix alone enumerates routes with zero checks claimed. Keep other workflow, integration, contract and operational results alongside this report.
