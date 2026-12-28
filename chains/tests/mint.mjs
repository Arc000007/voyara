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
  AccountState,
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
await send(instructions);
const m = getMintDecoder().decode(svm.getAccount(mint).data),
  t = getTokenDecoder().decode(svm.getAccount(token).data);
assert.equal(m.supply, 1n);
assert.equal(m.decimals, 0);
assert.equal(m.mintAuthority.__option, "None");
assert.equal(m.freezeAuthority.__option, "None");
assert.equal(t.owner, holder.address);
assert.equal(t.mint, mint);
assert.equal(t.amount, 1n);
assert.equal(t.state, AccountState.Frozen);
await send((await issue(holder.address)).instructions, true);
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
console.log("SPL mint, supply, holder, freeze and duplicate checks passed");
