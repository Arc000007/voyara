import { readFileSync } from "node:fs";
import { createHash, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { LiteSVM, FailedTransactionMetadata } from "litesvm";
import {
  address,
  generateKeyPairSigner,
  getAddressEncoder,
  getProgramDerivedAddress,
  lamports,
  createTransactionMessage,
  setTransactionMessageFeePayerSigner,
  appendTransactionMessageInstructions,
  signTransactionMessageWithSigners,
  getSignatureFromTransaction,
  pipe,
} from "@solana/kit";
import { instruction } from "./tests/instruction.mjs";
import { accessToken } from "./access-token.mjs";
import { checkPass } from "./tests/check-pass.mjs";

const programs = {
  Passport: "temporary_access_nft",
  Help: "emergency_alert",
  Complaints: "efir",
};
const bytes = (key) => Buffer.from(getAddressEncoder().encode(key));
export async function ledger() {
  const vm = new LiteSVM(),
    records = new Map(),
    bindings = new Map();
  for (const [kind, name] of Object.entries(programs)) {
    const idl = JSON.parse(readFileSync("build/" + name + ".json", "utf8"));
    assert(
      readFileSync("Anchor.toml", "utf8").includes(
        name + ' = "' + idl.address + '"',
      ),
    );
    vm.addProgram(
      idl.address,
      readFileSync("target/sbpf-solana-solana/release/" + name + ".so"),
    );
    bindings.set(kind, idl);
  }
  async function run({
    kind,
    key,
    commitment,
    action,
    expires,
    start,
    wallet,
    stage,
    alert,
    code,
  }) {
    const idl = bindings.get(kind);
    assert(idl && /^[a-f0-9]{64}$/.test(key));
    const passport = kind === "Passport",
      help = kind === "Help";
    const now = Math.floor(Date.now() / 1000);
    const clock = vm.getClock();
    clock.unixTimestamp = BigInt(now);
    vm.setClock(clock);
    let item = records.get(key);
    if (!item) {
      if (action === "read" || action === "check")
        return { status: "Not recorded" };
      assert.equal(action, "sync");
      if (passport) assert(expires > now && start < expires);
      const actor = await generateKeyPairSigner(),
        peer = await generateKeyPairSigner();
      for (const user of [actor, peer])
        vm.airdrop(user.address, lamports(200000000n));
      const holder = wallet ? address(wallet) : peer.address;
      const reference = createHash("sha256")
        .update(JSON.stringify([key, commitment, holder]))
        .digest();
      const [record] = await getProgramDerivedAddress({
        programAddress: idl.address,
        seeds: [bytes(actor.address), reference],
      });
      item = {
        actor,
        peer,
        holder,
        record,
        reference,
        stage: 0,
        commitment,
        kind,
      };
    }
    const { actor, peer, holder, record, reference } = item;
    assert.equal(item.kind, kind);
    if (item.commitment !== commitment)
      return { status: "Source changed · unverified" };
    function inspect() {
      const account = vm.getAccount(record);
      assert.equal(account.programAddress, idl.address);
      const data = Buffer.from(account.data);
      const expected = Buffer.concat([
        Buffer.from(idl.accounts[0].discriminator),
        reference,
        bytes(actor.address),
        bytes(peer.address),
        Buffer.from([item.stage]),
      ]);
      assert(data.subarray(0, expected.length).equals(expected));
      if (passport) {
        assert.equal(data.readBigInt64LE(109), BigInt(expires));
        checkPass(
          item.mint,
          holder,
          vm.getAccount(item.mint),
          vm.getAccount(item.token),
        );
      }
    }
    async function send(method, signer, args, next) {
      const ix = instruction(
        idl,
        method,
        signer,
        peer,
        record,
        reference,
        args,
      );
      const pass =
        method === "issue"
          ? await accessToken(actor, holder, record, (n) =>
              vm.minimumBalanceForRentExemption(n),
            )
          : null;
      vm.expireBlockhash();
      const tx = await pipe(
        createTransactionMessage({ version: 0 }),
        (m) => setTransactionMessageFeePayerSigner(actor, m),
        (m) => vm.setTransactionMessageLifetimeUsingLatestBlockhash(m),
        (m) =>
          appendTransactionMessageInstructions(
            [ix, ...(pass?.instructions ?? [])],
            m,
          ),
        signTransactionMessageWithSigners,
      );
      const result = vm.sendTransaction(tx);
      assert(
        !(result instanceof FailedTransactionMetadata),
        "Solana execution failed",
      );
      item.signature = getSignatureFromTransaction(tx);
      assert(vm.getTransaction(item.signature));
      item.stage = next;
      if (pass) {
        item.mint = pass.mint;
        item.token = pass.token;
      }
      records.set(key, item);
      inspect();
    }
    if (item.stage) inspect();
    if (!item.stage) {
      if (passport)
        await send("issue", actor, { zone: 1, expires: BigInt(expires) }, 1);
      else if (help) await send("record_alert", actor, { kind: alert }, 1);
      else await send("register", actor, {}, 1);
    }
    if (action === "sync" && !passport) {
      while (item.stage < stage) {
        const next = item.stage === 2 && stage === 4 ? 4 : item.stage + 1;
        await send(
          help ? (next === 2 ? "acknowledge" : "resolve") : "transition",
          peer,
          { next },
          next,
        );
      }
    }
    if (passport && action === "revoke" && item.stage === 1)
      await send("revoke", actor, {}, 2);
    const active =
      passport && item.stage === 1 && now >= start && now < expires;
    if (action === "check") {
      if (!active || !item.code || item.code !== code || item.until <= now)
        return { status: "Not verified" };
      item.code = null;
      await send("verify", peer, {}, 1);
      return { status: "Solana visit confirmed" };
    }
    if (action === "present" && active) {
      item.code = randomBytes(16).toString("hex");
      item.until = now + 90;
    }
    if (action === "verify" && active) await send("verify", peer, {}, 1);
    const status = passport
      ? item.stage === 2
        ? "Revoked"
        : now < start
          ? "Scheduled"
          : active
            ? "Active"
            : "Expired"
      : (help
          ? ["", "Recorded", "Acknowledged", "Resolved"]
          : ["", "Filed", "Accepted", "Escalated", "Closed"])[item.stage];
    return {
      status,
      code: action === "present" && active ? item.code : undefined,
      signature: item.signature,
      record,
      mint: item.mint,
      holder: passport ? holder : undefined,
      linked: passport && holder !== peer.address,
      behind: !passport && item.stage < stage,
    };
  }
  let queue = Promise.resolve();
  return (input) => {
    const result = queue.then(() => run(input));
    queue = result.catch(() => {});
    return result;
  };
}
