# Phase 12 · Local wallet linking

Apply migration 0007_wallets before serving the Account page. Wallets are optional and confer no authority over bookings, identity issuance or emergency responses. The app does not accept private keys or request transactions. Linking stores a public address. Unlink removes the Voyara binding. Browser permission removal is separate.

## Networks

Use an isolated test profile only. The browser checks EVM chain 31337 before signing and checking balances. The server verifies message ownership independently. EVM signatures alone do not attest which network is selected. Solana message signing is network-independent. Phantom and Solflare sign the same restricted statement. Balances require a local validator at 127.0.0.1 on port 8899 and its public genesis hash in SOLANA_LOCAL_GENESIS. If no matching validator is running, leave this setting unset. The Phase 11 validator is intentionally disposable and isolated. Never configure public RPC or real funds for these tests.

## Boundaries

One pending challenge per session expires after two minutes. A signature attempt consumes it. Another session cannot complete it. The database enforces one account per address and network, and one address per network for each traveller. Admin sign-in is excluded. Account deletion revokes sessions and removes bindings on erasure. No wallet can replace account authentication.

## Verification

Run scripts/dashboard-test.mjs against disposable local PostgreSQL with the test app running. The [wallet suite](../../scripts/wallet-test.mjs) uses ephemeral keys and synthetic browser providers. It checks ownership, cross-session rejection, replay, duplicates, cancellation, wrong EVM chain, balance presentation, persistence and unlink. Optional Solana balance assertions use a loopback fixture with SOLANA_LOCAL_GENESIS set to fixture. Live extension confirmation, local validator provisioning and production wallet support remain separate checks.

For rollback, stop wallet requests and revert the app first. Keep the additive tables until any required deletion or retention process has been completed.
