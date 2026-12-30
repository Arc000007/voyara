import { settlementService } from "./settlement.mjs";
import { createServer } from "node:http";
import { mkdirSync, readFileSync } from "node:fs";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import {
  ContractFactory,
  ZeroAddress,
  Wallet,
  JsonRpcProvider,
  parseEther,
  toQuantity,
  solidityPackedKeccak256,
} from "ethers";
import solc from "solc";
import { inspectVisit } from "./passport.mjs";

process.umask(0o077);
mkdirSync("build", { recursive: true });
const source = "VisitPassport.sol";
const compiled = JSON.parse(
  solc.compile(
    JSON.stringify({
      language: "Solidity",
      sources: {
        "SimpleVendorRegistry.sol": {
          content: readFileSync("contracts/SimpleVendorRegistry.sol", "utf8"),
        },
        "StandaloneBookingEscrow.sol": {
          content: readFileSync(
            "contracts/StandaloneBookingEscrow.sol",
            "utf8",
          ),
        },
        "ZonePass.sol": {
          content: readFileSync("contracts/ZonePass.sol", "utf8"),
        },
        [source]: { content: readFileSync("contracts/" + source, "utf8") },
      },
      settings: {
        evmVersion: "cancun",
        outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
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
const { abi, evm } = compiled.contracts[source].VisitPassport;
const arch = process.arch === "x64" ? "amd64" : process.arch;
const node = spawn(
  "./node_modules/@foundry-rs/anvil-" +
    process.platform +
    "-" +
    arch +
    "/bin/anvil",
  [
    "--accounts",
    "0",
    "--port",
    "0",
    "--host",
    "127.0.0.1",
    "--chain-id",
    "31337",
    "--block-time",
    "2",
  ],
  { env: { PATH: process.env.PATH }, stdio: ["ignore", "pipe", "ignore"] },
);
let provider;
try {
  const timer = setTimeout(() => node.kill(), 15000);
  for await (const line of createInterface({ input: node.stdout })) {
    const port = /^Listening on 127\.0\.0\.1:(\d+)$/.exec(line);
    if (port) {
      provider = new JsonRpcProvider("http://127.0.0.1:" + port[1], undefined, {
        cacheTimeout: -1,
        pollingInterval: 200,
      });
      break;
    }
  }
  clearTimeout(timer);
  if (!provider || (await provider.getNetwork()).chainId !== 31337n)
    throw Error("Anvil unavailable");
  const signer = Wallet.createRandom().connect(provider);
  await provider.send("anvil_setBalance", [
    signer.address,
    toQuantity(parseEther("1")),
  ]);
  const contract = await new ContractFactory(
    abi,
    evm.bytecode.object,
    signer,
  ).deploy();
  await contract.waitForDeployment();
  const zoneBuild = compiled.contracts["ZonePass.sol"].ZonePass;
  const passes = await new ContractFactory(
    zoneBuild.abi,
    zoneBuild.evm.bytecode.object,
    signer,
  ).deploy(contract.target);
  await passes.waitForDeployment();
  const deployment = { address: contract.target, issuer: signer.address };
  let settle;
  async function handle({ action, visit, previous, accessZone, replay }) {
    if (action === "replayStay") {
      settle ??= await settlementService(provider, signer, compiled);
      return settle(replay);
    }
    if (action === "fileComplaint" || action === "verifyComplaint") {
      if (!/^0x[0-9a-f]{64}$/.test(visit.ref)) throw Error();
      let hash = visit.hash;
      if (action === "fileComplaint") {
        const tx = await signer.sendTransaction({
          to: signer.address,
          data: visit.ref,
        });
        await tx.wait();
        hash = tx.hash;
      }
      if (!/^0x[0-9a-f]{64}$/.test(hash)) throw Error();
      const tx = await provider.getTransaction(hash);
      const receipt = await provider.getTransactionReceipt(hash);
      if (
        !tx ||
        tx.from !== signer.address ||
        tx.to !== signer.address ||
        tx.data !== visit.ref ||
        receipt?.status !== 1
      )
        throw Error();
      return { hash, block: receipt.blockNumber };
    }
    if (action === "deployment") return deployment;
    if (visit.contract !== deployment.address) throw Error();
    const inspect = (v) => inspectVisit(provider, deployment, v);
    // One non-transferable token per visit and zone.
    if (["grant", "checkpoint", "withdrawPass", "zoneInfo"].includes(action)) {
      if ((await inspect(visit))?.status !== "active") throw Error();
      if (![1, 2, 3].includes(accessZone)) throw Error();
      const token = BigInt(
        solidityPackedKeccak256(["bytes32", "uint32"], [visit.ref, accessZone]),
      );
      if (action === "grant") {
        const tx = await passes.issue(token, visit.ref, accessZone, visit.end);
        const receipt = await tx.wait();
        const mint = receipt.logs.find(
          (log) =>
            log.address === passes.target && log.fragment?.name === "Transfer",
        );
        if (
          receipt.status !== 1 ||
          mint?.args.from !== ZeroAddress ||
          mint.args.to !== visit.holder ||
          mint.args.tokenId !== token
        )
          throw Error();
      }
      const grant = await passes.grants(token);
      if (
        grant.visit !== visit.ref ||
        grant.zone !== BigInt(accessZone) ||
        (await passes.ownerOf(token)) !== visit.holder
      )
        throw Error();
      if (action === "withdrawPass") await (await passes.revoke(token)).wait();
      const remaining = Number(
        await passes.remaining(token, visit.holder, accessZone),
      );
      return {
        remaining,
        revoked:
          action === "withdrawPass"
            ? (await passes.grants(token)).revoked
            : grant.revoked,
      };
    }
    if (action === "inspect") return inspect(visit);
    if (previous && !(await inspect(previous))) throw Error();
    if (action === "revoke") {
      if (!(await inspect(visit))) throw Error();
      const tx = await contract.revoke(visit.ref);
      await tx.wait();
      return inspect(visit);
    }
    if (action !== "issue") throw Error();
    const tx = previous
      ? await contract.renew(previous.ref, visit.ref, visit.end)
      : await contract.issue(visit.ref, visit.holder, visit.start, visit.end);
    await tx.wait();
    const result = await inspect({ ...visit, hash: tx.hash });
    if (!result) throw Error();
    return { ...result, hash: tx.hash };
  }
  let queue = Promise.resolve();
  const server = createServer(async (req, res) => {
    try {
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 4096) throw Error();
      }
      const task = queue.then(() => handle(JSON.parse(body)));
      queue = task.catch(() => {});
      res.end(JSON.stringify(await task));
    } catch {
      res.writeHead(409).end();
    }
  });
  server.listen("build/issuer.sock");
  await once(server, "listening");
  console.log("Local passport issuer ready");
  process.once("SIGINT", () => server.close());
  process.once("SIGTERM", () => server.close());
  node.once("exit", () => server.close());
  await once(server, "close");
} finally {
  provider?.destroy();
  node.kill();
}
