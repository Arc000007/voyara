import assert from "node:assert/strict";
import {
  AccountState,
  getMintDecoder,
  getTokenDecoder,
  TOKEN_PROGRAM_ADDRESS,
} from "@solana-program/token";
export function checkPass(mint, holder, mintAccount, tokenAccount) {
  for (const account of [mintAccount, tokenAccount]) {
    assert.ok(account?.exists);
    assert.equal(account.programAddress, TOKEN_PROGRAM_ADDRESS);
  }
  const m = getMintDecoder().decode(mintAccount.data);
  const t = getTokenDecoder().decode(tokenAccount.data);
  assert.equal(m.supply, 1n);
  assert.equal(m.decimals, 0);
  assert.equal(m.isInitialized, true);
  assert.equal(m.mintAuthority.__option, "None");
  assert.equal(m.freezeAuthority.__option, "None");
  assert.equal(t.owner, holder);
  assert.equal(t.mint, mint);
  assert.equal(t.amount, 1n);
  assert.equal(t.state, AccountState.Frozen);
  return t;
}
