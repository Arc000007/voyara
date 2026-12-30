# Dashboard navigation and recovery

The Help shortcut stays above the desktop sidebar scroll area and in the sticky mobile header. On short landscape screens it moves to a fixed corner. It opens the local desk only. It never sends an alert. Dashboard keyboard users can focus Skip to content and press Enter to move to the main region. Keyboard focus remains visible inside the scrollable tabs.

Run `node scripts/readiness-browser.mjs` against an isolated production build on loopback. Set PREVIEW_ORIGIN to the local app address. The test checks browser response headers, the database health endpoint, install manifest, icons and the static offline recovery page. Only a disposable PostgreSQL database using the test harness's loopback connection format enables the synthetic traveller checks. Those cover navigation targets, keyboard focus and the help shortcut after scrolling at 1366, 390 and 320 pixels. The script removes the fixture. The dashboard test reports a skip when the local database guard is absent.

The offline page cannot submit reports or show current alerts. It contains no account content. Existing authentication, API, payment and form submissions bypass the offline fallback. Mobile installation and screen reader behavior still require physical device testing.
