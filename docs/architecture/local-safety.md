# Local safety brief

Apply migration 0011 before opening Safety. Administrators enter reviewed public headlines, HTTPS sources, UTC report times, topics, sectors and critical flags. Confirm permission to share and exclude personal information. HTTPS validation does not establish credibility. Administrators can withdraw reports. Refresh to retrieve new or withdrawn records.

Travellers choose one of the 15 [supported centres](../../src/app/cities.ts). Optional GPS suggests a centre within 15 km, allowing for accuracy, before manual confirmation. The component never uploads the fix. This is a limited city lookup. It cannot resolve addresses or municipal boundaries.

The nine-sector schematic counts crime reports by administrator-assigned sector. Counts are not verified incident totals or probabilities. Colour saturates at three and labels retain the count. The period applies to the whole view. Topic filtering affects only the article list, so current critical flags remain visible. Reports older than 24 hours are historical. After five minutes refresh the snapshot. Missing data means unknown coverage.

The [dashboard checks](../../scripts/dashboard-test.mjs) exercise disposable synthetic reports, access denial, rejected source schemes, publication, filtering, counting, withdrawal and stale states. No live data is bundled. Pune workbook provenance, permitted use, external feeds and general reverse geocoding remain open under #40 and #41.

## Review and freshness checks

An English keyword scan proposes topics and flags a small set of urgency expressions for the administrator. Negation, drill and withdrawal cues suppress the urgency suggestion. A reviewer must check the original HTTPS source and context. Applying a cue never publishes automatically. Changing the form resets the review checkbox. The displayed domain identifies the source but does not authenticate it.

Changing the proposed city clears the previous view until confirmation. Choosing a grid sector narrows source articles. Critical notices remain city-wide even when filters hide matching articles. The page shows source domain coverage and separate reporting and publication times. Critical extraction stops after five minutes without refresh. Planner citations use the same time limit and link to reviewed sources.

The [planner and advisory checks](../../scripts/planner-check.mjs) use synthetic headlines to exercise suggested classification, review reset, lifted warning suppression, filtering and city isolation.

## Historical counts

After migration 0022, an administrator can enter nine sector counts for a completed calendar month in Safety. Record public HTTPS dataset and licence links without credentials, query strings or fragments. Confirm the reuse rights and sector mapping separately. Voyara checks the form and does not verify that a licence grants publication rights. Enter zero only for a measured zero and leave withheld cells empty. No event-level worksheet, coordinates or names are required.

The historical grid appears after confirmation of the matching city. Its scale is relative to the selected month. Historical records never enter current alerts, advisory search or live report counts. A second submission for the same city and month is rejected. Admins may withdraw and replace an entry. No Pune workbook has been imported.

## Source review

The original Pune workbook has one worksheet. The package metadata did not identify a dedicated rights or source worksheet or custom metadata file. This does not establish reuse permission. No records were copied. Keep the city grid empty until an administrator verifies provenance, reuse rights and the assignment of sectors. The historical view displays publication date, total across covered cells, missing coverage and the relative shading scale separately from current alerts.

Under Publish a report, choose an authorized RSS or Atom file up to 500 KB. The browser extracts up to 50 unique direct HTTPS links with a timestamp and headline from the last 24 hours. It rejects external entity declarations, embedded credentials, query strings and fragments. Choose a story to fill a draft. Check its original source and supply the reporting area, sector, category and review confirmation before publishing. Loading the file sends no articles and does not subscribe to a feed.

Refresh USGS earthquakes requests the [USGS global magnitude 4.5+ daily feed](https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.atom) on administrator request. The browser contacts USGS directly, exposing the network IP. It omits credentials, GPS and referrer. Only recent Atom updates with USGS event links are offered. The update timestamp can differ from the earthquake time. A magnitude or nearby place name alone cannot establish local danger. Check the source and affected area before choosing a city. A failed refresh clears suggestions. Neither refresh nor file import publishes anything automatically.
