import { ledger } from "../solana-ledger.mjs";
import assert from "node:assert/strict";
import { generateKeyPairSigner } from "@solana/kit";
const run = await ledger(),
  now = Math.floor(Date.now() / 1000);
const trip = {
  kind: "Passport",
  key: "a".repeat(64),
  commitment: "trip",
  expires: now + 600,
  start: now - 5,
  action: "sync",
  wallet: (await generateKeyPairSigner()).address,
};
const [issued, duplicate] = await Promise.all([run(trip), run(trip)]);
assert(issued.mint);
assert.equal(issued.holder, trip.wallet);
assert.deepEqual(issued, duplicate);
assert.equal((await run({ ...trip, action: "verify" })).status, "Active");
assert.equal((await run({ ...trip, action: "revoke" })).status, "Revoked");
assert.equal((await run(trip)).status, "Revoked");
assert.match(
  (await run({ ...trip, commitment: "changed" })).status,
  /unverified/,
);
for (const [kind, end, label] of [
  ["Help", 3, "Resolved"],
  ["Complaints", 4, "Closed"],
]) {
  const source = {
    kind,
    key: kind[0] === "H" ? "b".repeat(64) : "c".repeat(64),
    commitment: "test",
    action: "sync",
    alert: 1,
  };
  for (let stage = 1; stage <= end; stage++) await run({ ...source, stage });
  assert.equal((await run({ ...source, action: "read" })).status, label);
}
console.log(
  "Solana pass, SPL owner, replay, revocation, incident and filing transitions passed",
);
