# Nearby services

Open Nearby in the traveller dashboard. The server omits this view from admin navigation and resolves an admin request for this section to Overview. Use GPS on a secure origin or enter latitude and longitude. GPS fills the form only. Coordinates stay in component memory until navigation.

Search sends the rounded centre (three decimal places), category and radius plus 85 metres to the public Overpass interpreter over HTTPS. The provider can see the request IP. No app cookies or referrer accompany it. Directions opens OpenStreetMap with the exact origin and destination only on link activation. No API keys or billing setup are required. Treat the public interpreter as a limited development dependency and review capacity before public rollout.

The north-up plot represents straight-line offsets, not streets. Results use named nodes and feature centres. The browser filters the returned sample to the requested radius and shows up to 12 nearest matches. Dense areas may exceed the 500-element sample. The map timestamp is the dataset timestamp. It cannot confirm opening hours, availability or individual feature freshness.

Changing any input cancels pending work and clears prior results. A failed GPS request allows manual entry. Timeouts, provider errors, partial error responses and data older than 24 hours or without timestamps are rejected. Retry with Search nearby.

## Local checks

Run the [dashboard suite](../../scripts/dashboard-test.mjs) against a disposable database and local app. Chrome intercepts Overpass requests with synthetic places and simulates GPS denial and success. Assertions cover admin exclusion, manual entry, failure and retry, stale data, radius filtering, category selectors, distance, marker selection, directions target and desktop and mobile overflow. This does not exercise physical GPS, provider uptime or external route generation.
