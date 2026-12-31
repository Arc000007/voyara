#!/usr/bin/env bash
# No keys or RPC access. Exercise the cluster guard with stub CLI commands.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
export HOME="$work"
cp devnet.sh "$work/"
cd "$work"
mkdir .voyara-devnet
touch .voyara-devnet/deployer.json
cat >solana <<'CLI'
#!/bin/bash
set -eu
test "$1" = --url
test "$2" = https://api.devnet.solana.com
test "$4" = "$HOME/.voyara-devnet/deployer.json"
case "$7" in
 genesis-hash) echo "$NETWORK";;
 balance) echo 'mock balance';;
 *) echo 'Unexpected RPC' >unexpected;exit 5;;
esac
CLI
chmod +x solana
export PATH="$work:$PATH"
export NETWORK=wrong
if bash devnet.sh deploy efir >log 2>&1;then exit 1;fi
grep -q 'Devnet identity check failed' log
export NETWORK=EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG
test "$(bash devnet.sh balance)" = 'mock balance'
if bash devnet.sh deploy unknown >log 2>&1;then exit 1;fi
grep -q 'Choose one' log
test ! -f unexpected
echo "Devnet endpoint, signer path, genesis rejection and program allowlist passed"
