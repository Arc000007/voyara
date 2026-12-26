#!/bin/sh
set -eu
cd "$(git rev-parse --show-toplevel)"
git diff --quiet HEAD -- || exit 1
git diff --cached --quiet HEAD -- || exit 1
node scripts/check-tracked.mjs
node scripts/check-parity.mjs
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
mkdir "$work/home" "$work/app"
git archive --format=tar -o "$work/source.tar" HEAD
tar -xf "$work/source.tar" -C "$work/app"
cd "$work/app"
# No developer environment files, saved npm identities or API keys enter this build.
env -i PATH="$PATH" HOME="$work/home" CI=true NEXT_TELEMETRY_DISABLED=1 \
  DATABASE_URL=postgresql://127.0.0.1:1/build_only NPM_CONFIG_USERCONFIG=/dev/null NPM_CONFIG_GLOBALCONFIG="$work/empty" \
  sh -ec 'npm ci --no-audit --no-fund --loglevel=error && npm audit --omit=dev --audit-level=high && npm run check'
