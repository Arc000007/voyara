# Managed stays

Apply migration 0015. A directory entry links to a hotel website. It provides no stock or price. Published local inventory uses one room per bookable unit. Vendor labels require an active verified vendor, and confer no payment authority. No supplier availability, exchange rate or payment API is involved.

Admins can add a locality, up to 15 amenities and one JPEG or PNG up to 3 MiB and 16 megapixels. The server re-encodes the image without embedded metadata. A published photo is public. The destination fallback is labelled separately. Search includes locality and amenities. Room rate timestamps reflect local edits only.

The server checks the INR nightly price and locks the room. A PostgreSQL exclusion constraint prevents overlapping active stays. For display only the simulation uses INR 10,000 per test SOL. Reservations stay payable at the property. Travellers can cancel for free through arrival day in India time before check-in. Special requests are optional and unconfirmed.

New bookings have an original JSON confirmation recorded on insertion. The database rejects edits to the snapshot, owner, rate or room. Current dates and status can change separately. This confirmation is not evidence of payment. Legacy reservations have no invented snapshot. Erasing a booking deletes its snapshot.

The [booking suite](../../scripts/booking-test.mjs) exercises photo publication, amenities, pricing, requests, receipt immutability, amendment, cancellation, simultaneous requests, check-in and checkout. The [dashboard suite](../../scripts/dashboard-test.mjs) covers vendor review. Verified settlement and supplier mapping remain separate work under #31 and #47.
