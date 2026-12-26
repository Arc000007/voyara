import { createServer } from "node:http";
import { mkdirSync, readFileSync } from "node:fs";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import {
  ContractFactory,
  Wallet,
  JsonRpcProvider,
  parseEther,
  toQuantity,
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
        [source]: { content: readFileSync("contracts/" + source, "utf8") },
      },
      settings: {
        evmVersion: "cancun",
        outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
      },
    }),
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
  const deployment = { address: contract.target, issuer: signer.address };
  async function handle({ action, visit, previous }) {
    if (action === "deployment") return deployment;
    if (visit.contract !== deployment.address) throw Error();
    const inspect = (v) => inspectVisit(provider, deployment, v);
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
