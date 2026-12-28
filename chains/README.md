# Voyara local blockchain workspace

Run from this folder. There are no remote RPC settings or real funds. The app does not load this package. Only fresh synthetic participants sign transactions. Never import a seed, token, wallet or provider configuration.

## Reproduce

Use Node 22, Docker with Linux amd64 support, Anza platform tools v1.59 and the Linux x86_64 Agave v2.2.20 test validator. Set PATH to include the platform tools rust/bin and llvm/bin first. The target is sbpf-solana-solana. AGAVE_BIN points to the directory containing the Linux solana-test-validator binary, even on macOS. The validator only runs inside Docker.

For Apple silicon, from this directory with Docker running, use a new empty cache. The following public downloads are verified before extraction.

```sh
set -eu
mkdir -p .cache/compiler .cache/validator
curl -qfsSL https://github.com/anza-xyz/platform-tools/releases/download/v1.59/platform-tools-osx-aarch64.tar.bz2 -o .cache/compiler.tar.bz2
curl -qfsSL https://github.com/anza-xyz/agave/releases/download/v2.2.20/solana-release-x86_64-unknown-linux-gnu.tar.bz2 -o .cache/agave.tar.bz2
echo '41a3910ad9409f4291816e53edf5a512e0791adc95cc38c21dc93df1f1934387  .cache/compiler.tar.bz2' | shasum -a 256 -c -
echo 'c9b57cc8a36b54c21b5de9f9065217499082446efffe22cb636c58b2858aceaa  .cache/agave.tar.bz2' | shasum -a 256 -c -
tar -xjf .cache/compiler.tar.bz2 -C .cache/compiler
tar -xjf .cache/agave.tar.bz2 -C .cache/validator solana-release/bin/solana-test-validator
export PATH="$PWD/.cache/compiler/rust/bin:$PWD/.cache/compiler/llvm/bin:$PATH"
export AGAVE_BIN="$PWD/.cache/validator/solana-release/bin"
sh verify.sh
```

The first run downloads public dependencies. Keep the compiler outside the repository or in the ignored cache. Build outputs and local receipts under build/ expire with the test networks. They are never app configuration.

## What the tests establish

- **EVM** launches its own Anvil process on a random loopback port with chain ID 31337 and no preset accounts. The compiler generates ABI files from the two contracts. Deployment receipts, runtime code and immutable role addresses are checked. The reviewer verifies vendors and attests one rating per stay. Vendors cannot self-verify. Only active registered wallets receive new escrow allocations.
- **Settlement policy** uses a single synthetic deadline. A guest can cancel before confirmation for a full refund. Early cancellation after confirmation pays an active vendor 10 percent, rounded down. An unchecked stay times out at the deadline with a full refund. A checked-in guest can release early. Anyone can trigger release after expiry. Disputes require a separate arbiter. Suspended vendors receive no new awards. Previously allocated credits remain withdrawable. Tests replay receipts twice, check both parties and the exact amount, then withdraw all credits.
- **Solana** compiles each Anchor program to SBF. The IDL generator reads Anchor's compiler output. Tests use that interface for account order, instruction encoding and event discriminators. LiteSVM checks account ownership, signer boundaries, expiry, duplicate creation, invalid transitions and repeat event reads. The independent validator uses a disposable ledger and a fresh genesis mint. It checks executable code, upgrade authority, genesis continuity, signed transaction IDs, confirmed events and program-owned records. The validator image has no network interface except loopback. Run the full suite whenever source changes.
- **Privacy** uses random references. Keep contact details, location, emergency messages, complaint text and evidence off chain. Both participants sign initial records in this harness. Only the specified operator can acknowledge or resolve a recorded alert. An alert record cannot substitute for emergency dispatch. Only the assigned officer can advance a case. Comments increment a counter without publishing their contents.

## Scope and recovery

This workspace is for repeatable local tests. The reviewer is trusted for reputation and arbitration. A test signer proves control of a synthetic account only. Real issuer and officer assignment, wallet linking, independent agency acknowledgement and database reconciliation belong to the later application phases. The Solana pass is an issuer-controlled entitlement with an immutable holder. Its access record alone does not mint a token. No transaction here issues a government identity or creates an official complaint.

A failed run must not update an app record. Discard its local output and rerun with a fresh ledger. No web database rollback is necessary. The test replay checks one run's receipts. Durable outbox recovery and dropped-transaction handling remain application integration work. Never deploy these development contracts to a public network or fund them with assets of value.

## Visit passport lifecycle

The Phase 13 local contract binds an opaque, independently random reference to a holder and a half-open visit window. Only the deploying test issuer can issue or replace a reference. The issuer or holder can revoke it. Renewal retires the previous reference atomically and cannot restore a revoked one. An expired credential can be renewed after a fresh review.

The [Anvil test](tests/evm.mjs) checks the confirmed issuance event, holder, exact start and expiry boundaries, duplicate references, unauthorized changes, renewal and revocation. It uses deterministic fixture labels for reproducibility. The application must use fresh random references, verify the visit and linked wallet privately, and reconcile the confirmed receipt before showing an issued credential. The contract alone does not provide issuance through the web app or a government identity.

## Local zone tokens

Run npm run test:evm after npm ci --ignore-scripts. The disposable EVM workspace deploys ZonePass against VisitPassport. The local issuer mints a non-transferable ERC-721 to the current visit holder. Its expiry cannot exceed the visit window. Tests independently verify the mint event, owner and balance, then check zone, holder, metadata revision, transfer and approval denial, expiry boundaries and revocation of the token or its parent visit.

A token remains in the wallet after expiry. Check remaining time against the holder and checkpoint zone every time. An expired, revoked or mismatched pass returns zero. Public metadata contains only synthetic zone, expiry and revision. This local contract does not establish a Solana mint, an agency trust relationship or a physical access decision. Production signers, checkpoint integration and mobile issuance are outside this contract test.

### Local Solana pass

Run npm run test:mint in chains for the standalone LiteSVM lifecycle. The Solana and validator clients append SPL issuance to the Anchor issue transaction. The mint derives from the issuer and first 32 characters of the public record address. One zero-decimal unit goes to a frozen holder account. Both mint and freeze authorities are removed. No private keys are persisted.

Always check the trusted issuer, active Anchor record, holder, zone and expiry. The token persists after revocation. The Anchor program permits standalone records, so the record alone cannot establish minting. This is a local SPL collectible without Metaplex artwork. The dashboard still uses the independent EVM issuer.
