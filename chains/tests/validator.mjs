import { checkPass } from "./check-pass.mjs";
import { accessToken } from "../access-token.mjs";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir, networkInterfaces } from "node:os";
import { join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import {
  createTransactionMessage,
  generateKeyPairSigner,
  getAddressEncoder,
  getAddressDecoder,
  getProgramDerivedAddress,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  appendTransactionMessageInstructions,
  signTransactionMessageWithSigners,
  getBase64EncodedWireTransaction,
  getSignatureFromTransaction,
  pipe,
} from "@solana/kit";
import { instruction } from "./instruction.mjs";

// Some Agave versions ignore --bind-address for RPC. Fail closed outside network isolation.
assert.deepEqual(
  Object.keys(networkInterfaces()),
  ["lo"],
  "Run the validator with Docker --network none",
);
const [actor, peer] = await Promise.all([
  generateKeyPairSigner(),
  generateKeyPairSigner(),
]);
const programs = ["temporary_access_nft", "emergency_alert", "efir"].map(
  (name) => ({
    idl: JSON.parse(readFileSync("build/" + name + ".json", "utf8")),
    file: resolve("target/sbpf-solana-solana/release/" + name + ".so"),
  }),
);
const root = mkdtempSync(join(tmpdir(), "voyara-validator-"));
const child = spawn(
  "solana-test-validator",
  [
    "--bind-address",
    "127.0.0.1",
    "--rpc-port",
    "18899",
    "--faucet-port",
    "18901",
    "--ledger",
    "ledger",
    "--mint",
    actor.address,
    ...programs.flatMap(({ idl, file }) => [
      "--upgradeable-program",
      idl.address,
      file,
      actor.address,
    ]),
  ],
  { cwd: root, env: { HOME: root, PATH: process.env.PATH }, stdio: "ignore" },
);
const closed = once(child, "close");
async function rpc(method, ...params) {
  const response = await fetch("http://127.0.0.1:18899", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(3000),
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const payload = await response.json();
  assert(!payload.error, method + " failed: " + payload.error?.message);
  return payload.result;
}
async function waitFor(read) {
  for (let n = 0; n < 100; n++) {
    assert(
      child.exitCode === null && !child.signalCode,
      "Validator stopped before confirmation " +
        child.exitCode +
        " " +
        child.signalCode,
    );
    const value = await read();
    if (value) return value;
    await delay(250);
  }
  throw Error("Local validator timed out");
}
const info = async (key) =>
  (
    await rpc("getAccountInfo", key, {
      encoding: "base64",
      commitment: "confirmed",
    })
  ).value;
try {
  await waitFor(() =>
    rpc("getHealth")
      .then((x) => x === "ok")
      .catch(() => false),
  );
  assert(
    (await rpc("getBalance", actor.address)).value > 0,
    "Wrong validator genesis mint",
  );
  const genesis = await rpc("getGenesisHash");
  await waitFor(
    async () => (await rpc("getSlot", { commitment: "confirmed" })) > 1,
  );
  await rpc("requestAirdrop", peer.address, 1000000000);
  await waitFor(
    async () =>
      (await rpc("getBalance", peer.address, { commitment: "confirmed" }))
        .value > 0,
  );
  const receipts = [];
  for (const { idl, file } of programs) {
    const deployed = await info(idl.address);
    assert(deployed.executable);
    let code = Buffer.from(deployed.data[0], "base64");
    // An upgradeable loader account points at a separate ProgramData account.
    if (code.length === 36 && code.readUInt32LE() === 2) {
      const data = await info(getAddressDecoder().decode(code.subarray(4)));
      assert.equal(data.owner, deployed.owner);
      const bytes = Buffer.from(data.data[0], "base64");
      assert.equal(bytes.readUInt32LE(), 3);
      assert.equal(bytes[12], 1);
      assert.equal(
        getAddressDecoder().decode(bytes.subarray(13, 45)),
        actor.address,
        "Unexpected upgrade authority",
      );
      code = bytes.subarray(45);
    }
    assert(code.equals(readFileSync(file)), "Validator bytecode mismatch");
    const reference = randomBytes(32);
    const [record] = await getProgramDerivedAddress({
      programAddress: idl.address,
      seeds: [getAddressEncoder().encode(actor.address), reference],
    });
    const ix = instruction(
      idl,
      idl.instructions[0].name,
      actor,
      peer,
      record,
      reference,
      {
        zone: 1,
        expires: BigInt(Math.floor(Date.now() / 1000) + 3600),
        kind: 1,
      },
    );
    const pass =
      idl.metadata.name === "temporary_access_nft"
        ? await accessToken(actor, peer.address, record, async (n) =>
            BigInt(await rpc("getMinimumBalanceForRentExemption", Number(n))),
          )
        : null;
    const { value: lifetime } = await rpc("getLatestBlockhash", {
      commitment: "confirmed",
    });
    const tx = await pipe(
      createTransactionMessage({ version: 0 }),
      (m) => setTransactionMessageFeePayerSigner(actor, m),
      (m) => setTransactionMessageLifetimeUsingBlockhash(lifetime, m),
      (m) =>
        appendTransactionMessageInstructions(
          [ix, ...(pass?.instructions ?? [])],
          m,
        ),
      signTransactionMessageWithSigners,
    );
    const sig = await rpc(
      "sendTransaction",
      getBase64EncodedWireTransaction(tx),
      { encoding: "base64", preflightCommitment: "confirmed" },
    );
    assert.equal(sig, getSignatureFromTransaction(tx));
    const receipt = await waitFor(() =>
      rpc("getTransaction", sig, {
        commitment: "confirmed",
        maxSupportedTransactionVersion: 0,
      }),
    );
    assert.equal(receipt.meta.err, null);
    if (pass) {
      const read = async (address) => {
        const account = await info(address);
        assert.ok(account);
        return {
          exists: true,
          programAddress: account.owner,
          data: Buffer.from(account.data[0], "base64"),
        };
      };
      checkPass(
        pass.mint,
        peer.address,
        await read(pass.mint),
        await read(pass.token),
      );
      const balance = await rpc("getTokenAccountBalance", pass.token, {
        commitment: "confirmed",
      });
      assert.equal(balance.value.amount, "1");
      assert.equal(balance.value.decimals, 0);
    }
    const event = Buffer.concat([
      Buffer.from(idl.events[0].discriminator),
      reference,
      Buffer.from([1]),
    ]);
    assert(
      receipt.meta.logMessages.includes(
        "Program data: " + event.toString("base64"),
      ),
    );
    const saved = await info(record);
    assert.equal(saved.owner, idl.address);
    assert.deepEqual(
      Buffer.from(saved.data[0], "base64").subarray(8, 40),
      reference,
    );
    receipts.push({ program: idl.address, sig, slot: receipt.slot, record });
  }
  assert.equal(await rpc("getGenesisHash"), genesis);
  writeFileSync(
    "build/validator.json",
    JSON.stringify({ ephemeral: true, genesis, receipts }, null, 2),
  );
  console.log(
    "Agave: three executable bytecode checks and confirmed local receipts passed",
  );
} finally {
  child.kill("SIGKILL");
  await closed;
  rmSync(root, { recursive: true, force: true });
}
