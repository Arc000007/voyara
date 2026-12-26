# Blockchain readiness

All five programs below are migration requirements. None is certified deployed or ready to handle funds. No original wallet or configuration is required to plan or build the application.

| Program | Responsibility | Required local evidence |
|---|---|---|
| Solidity SimpleVendorRegistry | Registration, ID and address lookup, listing, verification, reputation | A vendor cannot self-verify. Suspended vendors cannot receive new settlements. Events agree with vendor state. |
| Solidity StandaloneBookingEscrow | Fund, confirm, check in, release, cancel, dispute, resolve, balances and account histories | Match the ABI and enforce an explicit timeout and penalty policy. Test time boundaries, independent parties, conserved totals and exactly one terminal outcome. |
| Anchor temporary-access-nft | Issue, verify, expire, revoke and update metadata | Assert issuer and holder permissions. Demonstrate non-transferability and token existence separately. An access account alone is insufficient evidence of minting. |
| Anchor emergency-alert | Panic, geofence and anomaly receipt, contacts and resolution | Keep contacts, coordinates and incident narrative private. A delayed or failed chain must not block delivery or create a false responder acknowledgement. |
| Anchor efir | Register, assign, comment, transition and escalate | Check officer permissions, private evidence and independent acknowledgement. Never store complaint text, contact details or coordinates publicly. |

## Phase 11 entry checks

Reconstruct the workspace from reviewed specifications. Only the temporary-access program has a tracked child Cargo manifest. Treat Anchor configuration, deployment JSON, hardcoded destinations and manually encoded interfaces as unverified. The old devnet script writes frontend metadata. Validate a clean build, generated interfaces, chain identity, deployed bytecode or program identity and independent receipts on a local validator and local EVM.

## Phase 11 local evidence

The [isolated workspace](../../chains/README.md) generates ABI and IDL files from source. [Anvil](../../chains/tests/evm.mjs) checks local chain identity, registry and escrow deployment, four settlement outcomes, event replay and withdrawals. [LiteSVM](../../chains/tests/solana.mjs) exercises signed transitions, failure cases and replay. [Agave](../../chains/tests/validator.mjs) independently checks the three genesis-loaded executables and confirmed transactions on a disposable ledger with external networking disabled.

These checks cover local infrastructure. They do not certify a commercial escrow, an official complaint, a minted token or an emergency response. Domain integrations and their acceptance tests remain tracked separately.

## Reconciliation

Bind a single local network, contract version and unique operation ID to each intent. Verify network, parties, amount, event and confirmation before updating domain state. Deduplicate retries, handle dropped submissions and recheck events after restart. Quarantine disagreement for review. Test double submission, stale inventory, rejected signatures, cancelled transfers and failed payouts. A wallet balance change or a transaction string alone cannot confirm a reservation.

Digital ID memos, pass entitlements, transferable hotel tickets and simulated pool assets have separate rules. Never allow a ticket sale to transfer a personal identity or restricted access pass. Test assets have no redemption value. Mainnet, real payments, cross-chain bridges and external deployment are outside this phase.
