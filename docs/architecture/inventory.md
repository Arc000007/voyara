# Managed stays

Apply migrations through 0020. A directory entry links to a hotel website. It provides no stock or price. Published local inventory uses one room per bookable unit. Vendor labels require an active verified vendor, and confer no payment authority. No supplier availability, exchange rate or payment API is involved.

Admins can add a locality, up to 15 amenities and one JPEG or PNG up to 3 MiB and 16 megapixels. The server re-encodes the image without embedded metadata. A published photo is public. The destination fallback is labelled separately. Search includes locality and amenities. Room rate timestamps reflect local edits only.

The server checks the INR nightly price and locks the room. A PostgreSQL exclusion constraint prevents overlapping active stays. For display only the simulation uses INR 10,000 per test SOL. Reservations stay payable at the property. Travellers can cancel for free through arrival day in India time before check-in. Special requests are optional and unconfirmed.

New bookings have an original JSON confirmation recorded on insertion. The database rejects edits to the snapshot, owner, rate or room. Current dates and status can change separately. This confirmation is not evidence of payment. Legacy reservations have no invented snapshot. Erasing a booking deletes its snapshot.

The [booking suite](../../scripts/booking-test.mjs) exercises photo publication, amenities, pricing, requests, receipt immutability, amendment, cancellation, simultaneous requests, check-in and checkout. The [dashboard suite](../../scripts/dashboard-test.mjs) covers vendor review. Verified settlement and supplier mapping remain separate work under #31 and #47.

## Source checks

The five original directory entries are matched by destination, exact name and HTTPS link. Unmapped links are omitted from Stays. Directory data has unknown freshness. No supplier stock is inferred. The administrator route serializes name checks within a destination and rejects duplicate property names after trimming, case folding and collapsing whitespace. A dated local quote expires after 30 days and future-dated quotes are invalid. Save a new room rate to restore visibility. Existing undated local inventory remains clearly labelled. The reservation handler rechecks the same price freshness predicate as search.

Amendments apply the same local freshness and directory restrictions as reservations and retain the agreed rate. Admin verification records a SHA-256 fingerprint of the currently linked EVM address in the vendor review history. Migration 0020 assigns each wallet enrollment a new identifier. Reviews before this migration require suspension and a new review to display a payee. Reconnecting the same address cannot restore an old approval. Only a matching link on an active reviewed account shows a masked payee. Replacing or removing the wallet hides that association. Suspend and review again to establish a different link. The link is checked when displaying records and does not establish a settlement instruction. The booking suite covers synthetic wallet replacement, stale quotes, duplicate names and invalid source mapping.

## Directory observations

Apply migration 0021. In Hotels, expand Record a directory quote, choose the mapped property and check its official website independently. Record the exact dates, occupancy, UTC observation minute and total in INR including taxes, or mark the search sold out. The administrator must confirm a source check. The server rejects unknown properties, future times, expired observations and overlapping older submissions. A newer observation replaces the previous one. Remove quote withdraws it.

The directory card shows a staff observation only for the matching source, dates and party for 15 minutes. Changing dates or guest count hides it. Budget filters still show only managed rooms. The observations never become bookable inventory and authorize no payments. Live supplier synchronization requires an authorized feed.
