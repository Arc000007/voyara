# Voyara browser demo

A visitor can explore both roles without creating an account. State lives in one tab and clears on reload. Only the static demo assets are served.

1. Select Kyoto, Paris or Bali. Choose a stay length and book a sample stay.
2. Verify the demo passport receipt. The browser compares a SHA-256 digest with the current booking. This provides no identity or blockchain proof.
3. Simulate a lost passport. Open Help desk, acknowledge the request, start review and resolve it. Return to Traveller to see the result.
4. Try a non-sensitive sample image. The on-device classifier may abstain. The model lacks an ordinary-scene category and cannot assess danger.
5. Reset the demo before starting a new trip.

## Reproduce

After installing the pinned project dependencies, run these commands from the repository root.

```sh
output=$(node scripts/build-demo.mjs)
python3 -m http.server 48683 --bind 127.0.0.1 --directory "$output"
```

In another terminal with Chrome and the Playwright Firefox and WebKit binaries installed, run `node scripts/demo-test.mjs http://127.0.0.1:48683`. Use HTTPS for remote hosting because receipt verification requires a secure context. Publish only the generated directory. Keep its relative asset paths intact. The demo requires no environment file, database, account or external API.

## Full project

The private application adds server-side authorization, persistent inventory, verification, test chains and incident records. See [local acceptance](../docs/audit/local-acceptance.md) and [deployment requirements](../docs/audit/production-handoff.md). The browser demo never contacts an emergency service or processes a payment.
