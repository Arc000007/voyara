# Phase 34 · Devnet deployment

Only use synthetic records. Devnet is public. These programs accept participants supplied at creation and do not authenticate a public tourism authority. Deployment alone does not make the dashboard send transactions to Devnet. The existing dashboard issuer uses LiteSVM and a separate EVM service.

## Prepare

Run from the Voyara repository root in your own terminal. Requires Solana CLI and the pinned Anza platform tools in chains/.cache/compiler as described in [chain setup](../chains/README.md). The build uses a separate ignored staging directory and leaves localnet IDs unchanged.

1. Run `bash chains/devnet.sh setup`. This creates a dedicated fee payer and three program identities under `~/.voyara-devnet`. They are unencrypted test keys. Keep them outside Git and protect them, including the fee payer which retains upgrade authority. Never share files, recovery phrases or console secrets. No Phantom import is needed.
2. Use the printed deployer address at the [Solana Foundation faucet](https://faucet.solana.com/). Choose Devnet. Check `bash chains/devnet.sh balance`. The Phantom balance is independent. No real SOL is needed. If limited, wait for the faucet window.
3. Run `bash chains/devnet.sh build`. This substitutes the public IDs only in the build copy and compiles all three programs. The receipt manifest pins the three binaries.
4. Run one command at a time. Check the displayed authority, program address, balance and rent estimate before typing the program name. Budget extra for transaction fees and temporary accounts.

```bash
bash chains/devnet.sh deploy temporary_access_nft
bash chains/devnet.sh deploy emergency_alert
bash chains/devnet.sh deploy efir
```

The helper checks the Devnet genesis, pins the endpoint and requests explicit confirmation. It sets maximum program length to the current file size. A larger upgrade will need more space. Each deployment is followed by program inspection and a byte comparison against the downloaded binary. Inspect the displayed upgrade authority and Explorer link. Keep transaction IDs and public program IDs for integration.

For a timeout, first run `bash chains/devnet.sh verify efir` with the appropriate program name. Do not blindly redeploy, rotate keys or close accounts. The helper uses a dedicated per-program buffer signer to allow investigation of interrupted uploads. A byte mismatch or missing program needs investigation before integration.

## Verification boundary

Run `bash chains/tests/devnet-guard.sh` to check guard behavior without a wallet. This is a stub CLI test. It does not certify deployment. Before enabling public writes, verify the deployed IDs, bytes, authorities and expected signer policy, then test grant, expiry, revocation, alert routing and filing with synthetic data. Keep personal data and GPS off public chains.
