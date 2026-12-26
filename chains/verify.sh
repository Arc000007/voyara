#!/bin/sh
# Start here instead of using a personal npm, Cargo or Solana profile.
set -eu
cd "$(dirname "$0")"
mkdir -p .cache/home
export HOME="$PWD/.cache/home"
exec env -i HOME="$HOME" PATH="$PATH" AGAVE_BIN="${AGAVE_BIN:?Set AGAVE_BIN to the Linux validator directory}" \
  npm_config_userconfig=/dev/null npm_config_globalconfig="$HOME/empty" \
  CARGO_PROFILE_DEV_DEBUG=0 CARGO_INCREMENTAL=0 sh -ec '
  npm ci --ignore-scripts --no-fund --no-audit
  npm audit --audit-level=high
  cargo fetch --locked
  export CARGO_NET_OFFLINE=true
  npm test
'
