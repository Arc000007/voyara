# Issue 49 · Local release evidence

[Application revision a0f5159](https://github.com/Arc000007/voyara/commit/a0f5159bf03465285aa626c74c5b6838e9047428) adds an automated accessibility gate. [Development dependency refresh fe91a14](https://github.com/Arc000007/voyara/commit/fe91a14b3351d069c2780385d5bede2cc6ebdb73) addresses the moderate minimatch finding. No application runtime packages changed in that refresh.

## Reproduce

Use [local acceptance](local-acceptance.md) with `--identity` on an isolated machine. Run one copy at a time. [The sampler](../../scripts/release-sample.mjs) accepts only loopback HTTP and makes read-only requests. [Browser tests](../../scripts/readiness-browser.mjs) and [dashboard tests](../../scripts/dashboard-test.mjs) use synthetic accounts in disposable services. Never aim these tests at a deployed database. See the [workflow matrix](release-evidence.md) for authorization, error and recovery checks.

## Load sample

Ten concurrent clients each made twenty sequential requests against a local production build. Each request checked its response status and either main content or the readiness response. The timer includes reading the body. An error, unexpected redirect or ten-second timeout fails the run.

| Route | Successful requests | Local p95 |
|---|---:|---:|
| Home | 40 | 36 ms |
| Discovery | 40 | 39 ms |
| Traveller login | 40 | 30 ms |
| Admin login | 40 | 33 ms |
| Health | 40 | 30 ms |

This short sample excludes internet latency, sustained traffic, real suppliers and authenticated write throughput. Agree on peak concurrency, booking rate, duration and latency objectives before sizing deployment.

## Accessibility

The first scan caught insufficient contrast on the hovered Contact link. The shared hover rule now uses the theme action colour. The focused hover retest passed in light and dark mode. Axe 4.14.1 reported zero automated violations in the rerun across home in both themes, discovery, both login pages, traveller overview at 320 and 1366 pixels, and admin overview. The suite fails on detected violations. Incomplete checks remain visible separately.

Before release, check text over images and gradients in both themes. Compare visible control labels to announced names on both dashboards. With VoiceOver and TalkBack, verify menu focus, keyboard navigation, sign-in, booking confirmation, incident attachment, alert announcement and recovery after a denied permission. Use synthetic cases and local help desk only. Record device, OS, browser, result and any failure steps without personal data.

## Decisions for deployment

- Choose the supported devices, OS versions and languages. Arrange physical devices for installation, camera, microphone, GPS, offline and screen reader checks.
- Define traffic targets, acceptable downtime and data loss, incident owner and alert recipient. Choose hosting and identity domains. Deployment configuration belongs in the hosting environment.
- Confirm whether local-only demonstrations suffice. For live operations use the [per-workflow handoff](production-handoff.md) for operator agreements, authorized data sources, network selection and supplier access. Keep all secrets out of reports.
- Obtain independent review of photo classifier errors with approved examples, including ordinary scenes, before any safety decisions. A suggested label cannot authorize dispatch.

## Acceptance run

The isolated identity profile passed on a0f5159, including all 28 explicit method and route pairs, account separation, inbox verification, password reset, admin MFA, booking concurrency, local chain workflows, image privacy, offline recovery and database restart. The outage returned 503. All 20 readiness requests after restart succeeded with p95 of 31 ms. No live accounts, payment or external emergency delivery participated.

## Browser matrix

With a synthetic loopback production build running, install the Playwright test engines with `node_modules/.bin/playwright install firefox webkit` alongside Chrome, then run `PREVIEW_ORIGIN=http://127.0.0.1:3000 node scripts/browser-matrix.mjs` using the active port. The [matrix](../../scripts/browser-matrix.mjs) checks the landing page, traveller login, admin login and discovery at widths of 320 and 1366 pixels. It checks keyboard theme switching, persisted dark mode, horizontal overflow, page errors and main landmarks. These desktop engines cannot substitute for real mobile hardware.
