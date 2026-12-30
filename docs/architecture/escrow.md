# Local booking escrow

Start the disposable chains issuer and open Bookings as the owner of a completed reservation with an original confirmation. The property must have an active reviewed vendor verified before booking. The guest and vendor must differ. Expand Local escrow replay and run the check.

This demonstration uses the local Anvil network, chain 31337. Each reservation replay uses two synthetic wallets generated in memory. A test wei represents a rupee, with no market conversion or economic value. No user wallet is connected, no supplier is paid and no reservation is changed.

The server calculates the current stay total from the database and hashes the booking reference, dates, guest count, rate, amount and vendor ID. It checks eligibility again after reconciliation. The issuer registers a synthetic merchant, funds the contract with a ten-minute deadline and replays confirmation, check-in and release. The checker compares parties, amounts, ordered transitions, transaction destinations, receipt success and a unique settlement. Repeated runs read the same settlement during the issuer session. Restarting the issuer resets the sandbox.

The [dashboard suite](../../scripts/dashboard-test.mjs) with TEST_PASSPORT=1 checks the flow, ownership denial, amount override and repeated receipt. The [EVM suite](../../chains/tests/evm.mjs) separately exercises deadline expiry, full refund, cancellation penalty, split resolution, duplicate claims, vendor suspension and withdrawals. A finalized local dispute replays the recorded refund and payout through the dispute branch. An unresolved dispute blocks replay. Cancellation refunds remain separate contract checks. This is not a checkout or a durable escrow ledger.
