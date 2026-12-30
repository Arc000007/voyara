# Local exchange and sandbox checkout

Only active travellers can claim 10,000 test TRAVEL once, move credits to and from simulated destination pools, or manage their future stays. Administrators see aggregate pool statistics. No asset has redemption value. The pool leaderboard uses the last 30 days of local test sales. Its hypothetical fee APR divides 30-day fees by current deposits, multiplied by 365/30. With no deposits it is undefined. No fee or yield is credited to depositors.

Owners can simulate approval, decline and refund for the current dates, guests and INR total. Each stay permits a single simulated approval. A change of terms or cancellation reverses it. The simulation does not charge a card, contact suppliers or settle the actual room price. Refund a simulated approval before converting or listing. No payment credentials are accepted.

Offers require confirmed stays, active local rooms and published hotels. The sale endpoint locks the booking and both wallets, checks seller and offer version, excludes open disputes and prevents self-purchase. Withdrawal or a change to the dates or guest count invalidates the offer. Offers expire at the start of arrival day in India. Buyers pay the listing price from test credits. Sellers receive that price minus one percent rounded down. The INR property charge remains separate.

The transfer transaction cancels the seller's reservation and creates one new confirmed booking for the buyer with the same terms. The ticket identifier moves to the new booking. The previous receipt stays with its owner. No guest requests, identity passes or wallet details transfer. Owners see their own transfer history, latest activity and recent checkout receipts. Searches can sort by price, arrival or favorite destination.

The [workflow suite](../../scripts/workflows-check.mjs) uses synthetic records and separate browser sessions to exercise overdrafts, checkout rejection, refund, price tampering, withdrawal, stale offers, resale, ownership, fees and expiry. These checks concern database simulations only. They do not demonstrate a public token, external payment processing or exchange settlement.
