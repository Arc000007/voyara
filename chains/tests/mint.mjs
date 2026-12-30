import { checkPass } from "./check-pass.mjs";
import assert from "node:assert/strict";
import { LiteSVM, FailedTransactionMetadata } from "litesvm";
import {
  generateKeyPairSigner,
  lamports,
  pipe,
  createTransactionMessage,
  setTransactionMessageFeePayerSigner,
  appendTransactionMessageInstructions,
  signTransactionMessageWithSigners,
} from "@solana/kit";
import {
  getMintDecoder,
  getTokenDecoder,
  getMintToInstruction,
  getThawAccountInstruction,
  getTransferInstruction,
} from "@solana-program/token";
import { accessToken } from "../access-token.mjs";
const svm = new LiteSVM();
const issuer = await generateKeyPairSigner(),
  holder = await generateKeyPairSigner();
svm.airdrop(issuer.address, lamports(2000000000n));
const issue = (record) =>
  accessToken(issuer, holder.address, record, (n) =>
    svm.minimumBalanceForRentExemption(n),
  );
async function send(instructions, fail = false) {
  svm.expireBlockhash();
  const tx = await pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(issuer, m),
    (m) => svm.setTransactionMessageLifetimeUsingLatestBlockhash(m),
    (m) => appendTransactionMessageInstructions(instructions, m),
    signTransactionMessageWithSigners,
  );
  const result = svm.sendTransaction(tx);
  assert.equal(
    result instanceof FailedTransactionMetadata,
    fail,
    result.toString(),
  );
}
const { mint, token, instructions } = await issue(holder.address);
// Simulate an invalid final instruction. A failed issue must leave no partial mint.
await send(
  [
    ...instructions,
    getMintToInstruction({ mint, token, mintAuthority: issuer, amount: 1n }),
  ],
  true,
);
assert.equal(svm.getAccount(mint).exists, false);
assert.equal(svm.getAccount(token).exists, false);
await send(instructions);
const t = checkPass(
  mint,
  holder.address,
  svm.getAccount(mint),
  svm.getAccount(token),
);
assert.throws(() =>
  checkPass(mint, issuer.address, svm.getAccount(mint), svm.getAccount(token)),
);
assert.throws(() =>
  checkPass(mint, holder.address, svm.getAccount(mint), { exists: false }),
);
const duplicate = await issue(holder.address);
assert.equal(duplicate.mint, mint);
await send(duplicate.instructions, true);
assert.equal(svm.getAccount(duplicate.token).exists, false);
const second = await issue(issuer.address);
assert.notEqual(second.mint, mint);
await send(second.instructions);
assert.equal(
  getTokenDecoder().decode(svm.getAccount(second.token).data).mint,
  second.mint,
);
await send(
  [getMintToInstruction({ mint, token, mintAuthority: issuer, amount: 1n })],
  true,
);
await send(
  [getThawAccountInstruction({ mint, account: token, owner: issuer })],
  true,
);
await send(
  [
    getTransferInstruction({
      source: token,
      destination: token,
      authority: holder,
      amount: 1n,
    }),
  ],
  true,
);
assert.equal(getMintDecoder().decode(svm.getAccount(mint).data).supply, 1n);
assert.deepEqual(getTokenDecoder().decode(svm.getAccount(token).data), t);
console.log(
  "SPL atomic rollback, retry, independent records, supply, holder, freeze and duplicate checks passed",
);
