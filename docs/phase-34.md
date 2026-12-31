# Phase 34 · Solana local walkthrough

## Wallet setup

1. For a first run, skip the extension. Create a trip covering today and open Passport. A temporary holder is generated if no Solana wallet is linked.
2. For a wallet-linked run, use a separate desktop browser profile. Install Phantom from https://phantom.com/download or Solflare from https://solflare.com/ using its official extension link. Create a new empty test wallet in the extension. Keep the recovery phrase offline and private. Never paste it into Voyara, a terminal, GitHub or chat. No SOL or faucet is needed.
3. Before minting, open Traveller dashboard → Account → Wallets. Choose Phantom or Solflare. Confirm the intended local origin and public address in the wallet. Sign only the one-time message for linking this account. Reject payments, transfers or token approvals. Check that the dashboard displays the expected public address.
4. Open Passport. Choose a trip and expand Solana · Visit NFT. Issue the passport and check its receipt. The holder is fixed at first issue. Use a new trip for a different holder. The NFT exists only inside LiteSVM. It will not appear on a public explorer or in an extension balance.
5. For an active visit, create a 90-second code and present it privately to a verifier. In the verifier dashboard open Verify → Solana · Check a visit. Reuse should fail. Revoking the visit invalidates its access record without burning the frozen token.
6. Submit a local incident under Help or a local complaint under Complaints. Expand Solana · Local proof and choose Sync Solana proof. Repeat after staff actions. Check Solana receipt reads the existing state. Admin assigns staff, operators acknowledge and resolve incidents, officers accept and close complaints. A rejected complaint has no matching Anchor transition. Unassigned and assigned cases share the initial chain state. No police or emergency agency is contacted.

## Engineering setup

Use an isolated checkout with the standard Voyara database and EVM issuer. Follow [chain prerequisites](../chains/README.md) to build the three local Anchor binaries and IDLs. From chains run npm run test:solana then node tests/dashboard-solana.mjs and node solana-service.mjs. Start the app from the repository root. Use one service process per checkout. Restarting the process clears its in-memory ledger and receipts. No original wallet or private key is required.

The issuer signs with transient local identities. A wallet signature proves address control at linking. The SPL token is frozen, supply one, decimals zero, with mint and freeze authorities removed. The temporary access program uses zone 1 for the visit, with a local delegate signer separate from the SPL owner. Verification checks the trip commitment, account, mint and token plus a one-time presentation. This is a local access credential, not a government document, independent wallet signature at presentation, or public NFT deployment. The EVM QR and zone workflow remains separate.

The optional service accepts requests over a private Unix socket. Case synchronization sends commitments and state, excluding raw case content and location. A user must explicitly sync updates. The service can reconstruct intermediate transitions from the current state. Its signatures attest to local execution, not the individual staff member or historical timing. Do not rely on these proofs for emergency delivery.

## Evidence

On the isolated Phase 34 instance the production build, local ledger test and scripts/solana-browser.mjs passed. The browser test uses a generated Ed25519 key and emulated Phantom interface, temporary role sessions and a clean disposable database. It uses the dashboard for assignment, acknowledgement, escalation, resolution and closure. Use only with TEST_PASSPORT=1, PREVIEW_ORIGIN pointing to the isolated loopback app, and DATABASE_URL pointing to its disposable database. Never use a shared or production database. A real browser wallet and Devnet remain untested.

## Read-only Devnet check

In the [Phantom extension](https://help.phantom.com/articles/view-testnets-in-phantom-5997313271699), select Settings → Developer Settings → Testnet Mode → Solana Devnet. Use an empty test account. Open Account → Wallets in Voyara and sign only the expected linking message on loopback. This message establishes control of the address for the local application.

Choose Devnet balance to explicitly share the linked public address with the Solana Devnet RPC provider. The server first checks the cluster genesis hash, then requests the balance. A fresh address normally returns 0 Devnet SOL. The plain Balance button still targets a separate local validator. No faucet, transfer, paid key or transaction approval is needed. Devnet reads do not move the local NFT or publish emergency information.

Set TEST_DEVNET_READ=1 only when intentionally running the optional network check in scripts/solana-browser.mjs. It submits the generated fixture public address only. The remaining integration checks use local services.
