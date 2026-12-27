import { inspectVisit } from "../passport.mjs";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import {
  ContractFactory,
  JsonRpcProvider,
  Wallet,
  ZeroAddress,
  ZeroHash,
  id,
  parseEther,
  toQuantity,
} from "ethers";
import solc from "solc";

const names = [
  "SimpleVendorRegistry",
  "StandaloneBookingEscrow",
  "VisitPassport",
  "ZonePass",
];
const sources = Object.fromEntries(
  names.map((name) => [
    name + ".sol",
    { content: readFileSync("contracts/" + name + ".sol", "utf8") },
  ]),
);
const output = JSON.parse(
  solc.compile(
    JSON.stringify({
      language: "Solidity",
      sources,
      settings: {
        evmVersion: "cancun",
        outputSelection: {
          "*": {
            "*": [
              "abi",
              "evm.bytecode.object",
              "evm.deployedBytecode.object",
              "evm.deployedBytecode.immutableReferences",
            ],
          },
        },
      },
    }),
    {
      import(path) {
        if (!path.startsWith("@openzeppelin/contracts/") || path.includes(".."))
          return { error: "Unsupported dependency" };
        return { contents: readFileSync("node_modules/" + path, "utf8") };
      },
    },
  ),
);
for (const error of output.errors ?? [])
  assert.notEqual(error.severity, "error", error.formattedMessage);
mkdirSync("build", { recursive: true });
const bin =
  "./node_modules/@foundry-rs/anvil-" +
  process.platform +
  "-" +
  (process.arch === "x64" ? "amd64" : process.arch) +
  "/bin/anvil";
const child = spawn(
  bin,
  [
    "--accounts",
    "0",
    "--host",
    "127.0.0.1",
    "--port",
    "0",
    "--chain-id",
    "31337",
  ],
  { env: { PATH: process.env.PATH }, stdio: ["ignore", "pipe", "ignore"] },
);
const stopped = once(child, "exit");
const timeout = setTimeout(() => child.kill(), 15000);
let provider;
try {
  for await (const line of createInterface({ input: child.stdout })) {
    const port = /^Listening on 127\.0\.0\.1:(\d+)$/.exec(line);
    if (port) {
      provider = new JsonRpcProvider("http://127.0.0.1:" + port[1], undefined, {
        cacheTimeout: -1,
        pollingInterval: 40,
      });
      break;
    }
  }
  clearTimeout(timeout);
  assert(provider, "Private Anvil startup failed");
  assert.equal((await provider.getNetwork()).chainId, 31337n);
  const [reviewer, vendor, guest, other] = await Promise.all(
    Array.from({ length: 4 }, async () => {
      const wallet = Wallet.createRandom().connect(provider);
      await provider.send("anvil_setBalance", [
        wallet.address,
        toQuantity(parseEther("1")),
      ]);
      return wallet;
    }),
  );
  const deployments = [];
  async function deploy(name, ...args) {
    const { abi, evm } = output.contracts[name + ".sol"][name];
    writeFileSync("build/" + name + ".abi.json", JSON.stringify(abi, null, 2));
    const contract = await new ContractFactory(
      abi,
      evm.bytecode.object,
      reviewer,
    ).deploy(...args);
    const receipt = await contract.deploymentTransaction().wait();
    assert.equal(receipt.status, 1);
    assert.equal(receipt.contractAddress, contract.target);
    let code = (await provider.getCode(contract.target)).slice(2);
    for (const { start, length } of Object.values(
      evm.deployedBytecode.immutableReferences,
    ).flat())
      code =
        code.slice(0, start * 2) +
        "00".repeat(length) +
        code.slice(2 * (start + length));
    assert.equal(code, evm.deployedBytecode.object);
    deployments.push({
      name,
      address: contract.target,
      transaction: receipt.hash,
    });
    return contract;
  }
  const registry = await deploy(names[0]);
  const escrow = await deploy(names[1], registry.target);
  assert.equal(await escrow.registry(), registry.target);
  assert.equal(await escrow.arbiter(), reviewer.address);
  const send = async (tx) => {
    const r = await (await tx).wait();
    assert.equal(r.status, 1);
  };
  const reject = (fn) => assert.rejects(fn, { code: "CALL_EXCEPTION" });
  const passport = await deploy(names[2]);
  const ref = id("synthetic-visit"),
    next = id("synthetic-replacement");
  const start = (await provider.getBlock("latest")).timestamp + 40;
  const end = start + 300;
  const holder = guest.address;
  await reject(() =>
    passport.connect(other).issue.staticCall(ref, holder, start, end),
  );
  await reject(() => passport.issue.staticCall(ref, ZeroAddress, start, end));
  await reject(() => passport.issue.staticCall(ref, holder, end, start));
  const issued = await passport.issue(ref, holder, start, end);
  const receipt = await issued.wait();
  const deployment = { address: passport.target, issuer: reviewer.address };
  const visit = { hash: receipt.hash, ref, holder, start, end };
  const inspect = (changes = {}) =>
    inspectVisit(provider, deployment, { ...visit, ...changes });
  assert.equal((await inspect()).status, "scheduled");
  for (const changes of [
    { hash: ZeroHash },
    { ref: next },
    { holder: other.address },
    { start: start + 1 },
    { end: end + 1 },
  ])
    assert.equal(await inspect(changes), null);
  for (const changes of [{ issuer: other.address }, { address: escrow.target }])
    assert.equal(
      await inspectVisit(provider, { ...deployment, ...changes }, visit),
      null,
    );
  assert.equal(
    await inspectVisit(
      { getNetwork: async () => ({ chainId: 1n }) },
      deployment,
      visit,
    ),
    null,
  );
  assert.equal(await passport.active(ref, holder), false);
  await reject(() => passport.issue.staticCall(ref, holder, start, end));
  await provider.send("evm_setNextBlockTimestamp", [start]);
  await provider.send("evm_mine", []);
  assert.equal(await passport.active(ref, holder), true);
  assert.equal((await inspect()).status, "active");
  assert.equal(await passport.active(ref, other.address), false);
  await reject(() => passport.connect(other).revoke.staticCall(ref));
  await reject(() => passport.renew.staticCall(ref, ref, end + 30));
  await provider.send("evm_setNextBlockTimestamp", [end]);
  await provider.send("evm_mine", []);
  assert.equal(await passport.active(ref, holder), false);
  assert.equal((await inspect()).status, "expired");
  const renewal = await passport.renew(ref, next, end + 300);
  await renewal.wait();
  const replacement = { hash: renewal.hash, ref: next, end: end + 300 };
  assert.equal((await inspect(replacement)).status, "active");
  assert.equal((await inspect()).status, "revoked");
  assert.equal((await passport.visits(ref)).revoked, true);
  assert.equal(await passport.active(next, holder), true);
  await send(passport.connect(guest).revoke(next));
  assert.equal((await inspect(replacement)).status, "revoked");
  assert.equal(await passport.active(next, holder), false);
  await reject(() => passport.renew.staticCall(next, id("third"), end + 600));
  console.log(
    "Visit passport issuance receipt, validity boundaries, renewal and revocation passed",
  );
  const zones = await deploy("ZonePass", passport.target);
  const visitId = id("synthetic-zone-visit");
  const now = (await provider.getBlock("latest")).timestamp;
  await send(passport.issue(visitId, holder, now, now + 500));
  assert.equal(await zones.balanceOf(holder), 0n);
  const until = now + 120;
  await reject(() =>
    zones.connect(guest).issue.staticCall(1, visitId, 7, until),
  );
  await reject(() => zones.issue.staticCall(1, visitId, 7, now + 501));
  await reject(() => zones.issue.staticCall(1, ref, 7, until));
  const mint = await (await zones.issue(1, visitId, 7, until)).wait();
  const transfer = mint.logs
    .map((log) => zones.interface.parseLog(log))
    .find((log) => log?.name === "Transfer");
  assert.deepEqual([...transfer.args], [ZeroAddress, holder, 1n]);
  assert.equal(await zones.ownerOf(1), holder);
  assert.equal(await zones.balanceOf(holder), 1n);
  await reject(() => zones.issue.staticCall(1, visitId, 7, until));
  const owned = zones.connect(guest);
  await reject(() => owned.transferFrom.staticCall(holder, other.address, 1));
  await reject(() =>
    owned["safeTransferFrom(address,address,uint256)"].staticCall(
      holder,
      other.address,
      1,
    ),
  );
  await reject(() => owned.approve.staticCall(other.address, 1));
  await reject(() => owned.setApprovalForAll.staticCall(other.address, true));
  await reject(() => owned.revise.staticCall(1, 2));
  await send(zones.revise(1, 2));
  const metadata = JSON.parse(
    Buffer.from((await zones.tokenURI(1)).split(",")[1], "base64").toString(),
  );
  assert.equal(metadata.revision, 2);
  assert.equal(await zones.remaining(1, other.address, 7), 0n);
  assert.equal(await zones.remaining(1, holder, 8), 0n);
  await send(zones.issue(2, visitId, 8, now + 300));
  await send(zones.issue(3, visitId, 9, now + 300));
  await reject(() => zones.connect(other).revoke.staticCall(2));
  await send(owned.revoke(2));
  assert.equal(await zones.remaining(2, holder, 8), 0n);
  await provider.send("evm_setNextBlockTimestamp", [until - 1]);
  await provider.send("evm_mine", []);
  assert.equal(await zones.remaining(1, holder, 7), 1n);
  await provider.send("evm_setNextBlockTimestamp", [until]);
  await provider.send("evm_mine", []);
  assert.equal(await zones.remaining(1, holder, 7), 0n);
  assert.equal(await zones.ownerOf(1), holder);
  await send(passport.revoke(visitId));
  assert.equal(await zones.remaining(3, holder, 9), 0n);
  console.log(
    "Zone NFT mint, holder, metadata, transfer denial, expiry and revocation passed",
  );
  const key = id("local-vendor");
  await reject(() => registry.connect(vendor).register.staticCall(ZeroHash));
  await send(registry.connect(vendor).register(key));
  await reject(() => registry.connect(vendor).verify.staticCall(key, true));
  await send(registry.verify(key, true));
  assert.equal(await registry.idOf(vendor.address), key);
  const buyer = escrow.connect(guest),
    seller = escrow.connect(vendor);
  const deadline = (await provider.getBlock("latest")).timestamp + 500;
  const fund = (ref) =>
    send(buyer.fund(ref, vendor.address, deadline, { value: 100n }));
  await reject(() =>
    buyer.fund.staticCall(ZeroHash, vendor.address, deadline, { value: 100n }),
  );
  for (const recipient of [ZeroAddress, other.address])
    await reject(() =>
      buyer.fund.staticCall(id("unknown"), recipient, deadline, {
        value: 100n,
      }),
    );
  const [stay, cancel, dispute, timeoutStay] = [
    "stay",
    "cancel",
    "dispute",
    "timeout",
  ].map(id);
  for (const ref of [stay, cancel, dispute, timeoutStay]) {
    await fund(ref);
    await reject(() =>
      buyer.fund.staticCall(ref, vendor.address, deadline, { value: 100n }),
    );
    await send(seller.advance(ref, 2));
  }
  await reject(() => seller.advance.staticCall(stay, 3));
  await send(buyer.advance(stay, 3));
  await send(buyer.release(stay));
  await reject(() => buyer.release.staticCall(stay));
  await send(registry.rate(key, stay, 5));
  await reject(() => registry.rate.staticCall(key, stay, 5));
  await send(buyer.cancel(cancel));
  await send(buyer.advance(dispute, 4));
  await reject(() => seller.resolve.staticCall(dispute, 60n));
  await reject(() => escrow.resolve.staticCall(dispute, 101n));
  await send(escrow.resolve(dispute, 60n));
  await send(registry.verify(key, false));
  await reject(() =>
    buyer.fund.staticCall(id("blocked"), vendor.address, deadline, {
      value: 100n,
    }),
  );
  await provider.send("evm_setNextBlockTimestamp", [deadline]);
  await provider.send("evm_mine", []);
  await reject(() => buyer.advance.staticCall(timeoutStay, 3));
  await send(buyer.cancel(timeoutStay));
  const settled = new Map();
  for (let replay = 0; replay < 2; replay++) {
    for (const log of await escrow.queryFilter("Settlement", 0)) {
      const receipt = await provider.getTransactionReceipt(log.transactionHash);
      assert.equal(receipt.status, 1);
      assert.equal(receipt.to, escrow.target);
      const [ref, refund, payout] = log.args;
      const record = await escrow.stays(ref);
      assert.equal(record.state, 5n);
      assert.equal(record.vendor, vendor.address);
      assert.equal(record.guest, guest.address);
      assert.equal(refund + payout, record.amount);
      if (settled.has(ref)) assert.equal(settled.get(ref).tx, receipt.hash);
      settled.set(ref, { tx: receipt.hash, payout, refund });
    }
  }
  assert.equal(settled.size, 4);
  assert.deepEqual(
    [...settled.values()].map((s) => s.payout),
    [100n, 10n, 60n, 0n],
  );
  assert.equal(await escrow.credit(guest.address), 230n);
  assert.equal(await escrow.credit(vendor.address), 170n);
  await send(seller.withdraw());
  await send(buyer.withdraw());
  assert.equal(await provider.getBalance(escrow.target), 0n);
  writeFileSync(
    "build/evm.json",
    JSON.stringify(
      {
        chain: 31337,
        ephemeral: true,
        deployments,
        settlements: Object.fromEntries(settled),
      },
      (_, v) => (typeof v === "bigint" ? v.toString() : v),
      2,
    ),
  );
  console.log(
    "EVM: four deployments, four settlements, replay and zero residual balance passed",
  );
} finally {
  clearTimeout(timeout);
  provider?.destroy();
  child.kill();
  await stopped;
}
