#!/bin/sh
set -eu
test -x "$AGAVE_BIN/solana-test-validator"
test -f build/solana.json
docker run --rm --platform linux/amd64 --network none --cap-drop ALL \
  --security-opt no-new-privileges --tmpfs /tmp:size=1g,mode=1777 \
  -v "$AGAVE_BIN/solana-test-validator:/usr/local/bin/solana-test-validator:ro" \
  -v "$PWD/node_modules:/app/node_modules:ro" -v "$PWD/tests:/app/tests:ro" \
  -v "$PWD/access-token.mjs:/app/access-token.mjs:ro" \
  -v "$PWD/target/sbpf-solana-solana/release:/app/target/sbpf-solana-solana/release:ro" \
  -v "$PWD/build:/app/build" -w /app node:22-bookworm-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e node tests/validator.mjs
