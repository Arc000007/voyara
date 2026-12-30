import { checkPass } from "./check-pass.mjs";
import { accessToken } from "../access-token.mjs";
import { instruction } from "./instruction.mjs";
import assert from "node:assert/strict";
import { randomBytes, createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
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
import { SYSTEM_PROGRAM_ADDRESS } from "@solana-program/system";

mkdirSync("build", { recursive: true });
const svm = new LiteSVM();
const [owner, peer, stranger] = await Promise.all(
  Array.from({ length: 3 }, () => generateKeyPairSigner()),
);
for (const signer of [owner, peer, stranger])
  svm.airdrop(signer.address, lamports(2_000_000_000n));
const config = readFileSync("Anchor.toml", "utf8");
const programs = new Set();
const receipts = [];
const bytes = (key) => Buffer.from(getAddressEncoder().encode(key));
function binding(name) {
  const pkg = name.replaceAll("_", "-");
  const raw = execFileSync(
    "cargo",
    [
      "test",
      "--locked",
      "-p",
      pkg,
      "--features",
      "idl-build",
      "--lib",
      "__anchor_private_print_idl",
      "--",
      "--nocapture",
      "--test-threads=1",
    ],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        ANCHOR_IDL_BUILD_PROGRAM_PATH: process.cwd() + "/programs/" + pkg,
      },
    },
  );
  const part = (label) =>
    JSON.parse(
      raw
        .split("--- IDL begin " + label + " ---")[1]
        .split("--- IDL end " + label + " ---")[0],
    );
  const idl = part("program");
  idl.address = address(JSON.parse(part("address")));
  assert.equal(idl.metadata.name, name);
  assert(config.split("\n").includes(name + ' = "' + idl.address + '"'));
  assert.notEqual(idl.address, SYSTEM_PROGRAM_ADDRESS);
  assert(!programs.has(idl.address));
  programs.add(idl.address);
  const event = part("event");
  idl.events = [event.event];
  idl.errors = part("errors");
  idl.types.push(...event.types);
  writeFileSync("build/" + name + ".json", JSON.stringify(idl, null, 2));
  return idl;
}

for (const name of ["temporary_access_nft", "emergency_alert", "efir"]) {
  const idl = binding(name),
    programAddress = idl.address;
  const binary = readFileSync(
    "target/sbpf-solana-solana/release/" + name + ".so",
  );
  svm.addProgram(programAddress, binary);
  assert(svm.getAccount(programAddress).executable);
  const reference = randomBytes(32);
  const [record] = await getProgramDerivedAddress({
    programAddress,
    seeds: [bytes(owner.address), reference],
  });
  const receipt = {
    name,
    programAddress,
    sha256: createHash("sha256").update(binary).digest("hex"),
    record,
    transactions: [],
  };
  receipts.push(receipt);
  async function invoke(method, actor, args, state) {
    const ix = instruction(idl, method, actor, peer, record, reference, args);
    const pass =
      method === "issue"
        ? await accessToken(actor, peer.address, record, (n) =>
            svm.minimumBalanceForRentExemption(n),
          )
        : null;
    svm.expireBlockhash();
    const tx = await pipe(
      createTransactionMessage({ version: 0 }),
      (m) => setTransactionMessageFeePayerSigner(actor, m),
      (m) => svm.setTransactionMessageLifetimeUsingLatestBlockhash(m),
      (m) =>
        appendTransactionMessageInstructions(
          [ix, ...(pass?.instructions ?? [])],
          m,
        ),
      signTransactionMessageWithSigners,
    );
    const result = svm.sendTransaction(tx);
    if (state === null) {
      assert(result instanceof FailedTransactionMetadata);
      return;
    }
    assert(!(result instanceof FailedTransactionMetadata), result.toString());
    const sig = getSignatureFromTransaction(tx);
    const stored = svm.getTransaction(sig);
    assert.deepEqual(stored.logs(), result.logs());
    const account = svm.getAccount(record);
    assert.equal(account.programAddress, programAddress);
    const expected = Buffer.concat([
      Buffer.from(idl.accounts[0].discriminator),
      reference,
      bytes(owner.address),
      bytes(peer.address),
      Buffer.from([state]),
    ]);
    assert.deepEqual(
      Buffer.from(account.data).subarray(0, expected.length),
      expected,
    );
    if (pass) {
      checkPass(
        pass.mint,
        peer.address,
        svm.getAccount(pass.mint),
        svm.getAccount(pass.token),
      );
      receipt.mint = pass.mint;
      receipt.token = pass.token;
    }
    receipt.transactions.push({ sig, state });
  }
  if (name === "temporary_access_nft") {
    const expires = svm.getClock().unixTimestamp + 100n;
    await invoke("issue", owner, { zone: 7, expires }, 1);
    await invoke("issue", owner, { zone: 7, expires }, null);
    await invoke("verify", stranger, {}, null);
    await invoke("verify", peer, {}, 1);
    await invoke("revise", owner, { revision: 1 }, 1);
    await invoke("revoke", peer, {}, null);
    const clock = svm.getClock();
    clock.unixTimestamp = expires;
    svm.setClock(clock);
    await invoke("verify", peer, {}, null);
    await invoke("revoke", owner, {}, 2);
  } else if (name === "emergency_alert") {
    await invoke("record_alert", owner, { kind: 1 }, 1);
    await invoke("resolve", peer, {}, null);
    await invoke("acknowledge", stranger, {}, null);
    await invoke("acknowledge", peer, {}, 2);
    await invoke("resolve", peer, {}, 3);
  } else {
    await invoke("register", owner, {}, 1);
    await invoke("comment", owner, {}, 1);
    await invoke("transition", stranger, { next: 2 }, null);
    for (const next of [2, 3, 4])
      await invoke("transition", peer, { next }, next);
    await invoke("comment", peer, {}, null);
  }
  const seen = new Set();
  for (let pass = 0; pass < 2; pass++)
    for (const { sig, state } of receipt.transactions) {
      const logs = svm.getTransaction(sig).logs();
      const event = Buffer.concat([
        Buffer.from(idl.events[0].discriminator),
        reference,
        Buffer.from([state]),
      ]);
      assert(
        logs.includes("Program data: " + event.toString("base64")),
        logs.join("\n"),
      );
      seen.add(sig);
    }
  assert.equal(seen.size, receipt.transactions.length);
  console.log(name, "verified", seen.size, "receipts and replay");
}
writeFileSync(
  "build/solana.json",
  JSON.stringify(
    { runtime: "local-litesvm", ephemeral: true, receipts },
    null,
    2,
  ),
);
