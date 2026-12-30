# Vendor directory

Apply migration 0014. Administrators assign the Vendor duty through Travellers. An active vendor registers a brand and description against published local inventory and supplies a private review reference. The owner and administrator can see the reference. The administrator checks identity and records a reason for each decision. Only one verified vendor can represent a property at once.

Search matches brand, property and destination. The directory hides suspended vendors and inactive accounts from other travellers. Completed stays booked since verification permit one rating by the guest. Own-property ratings, other guests and duplicate votes are denied. Ratings are removed with the booking.

The [dashboard tests](../../scripts/dashboard-test.mjs) cover registration, private reference visibility, self-verification denial, administrator review, rating restrictions and suspension. Use isolated synthetic data.

This database review grants no settlement privileges. The separate [local escrow](../../chains/contracts/StandaloneBookingEscrow.sol) checks its registry independently. The verified-wallet bridge and booking settlement remain open. No real identity provider or funds are involved.
