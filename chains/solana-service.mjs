import { createServer } from "node:http";
import { ledger } from "./solana-ledger.mjs";
process.umask(0o077);
const run = await ledger();
const server = createServer(async (req, res) => {
  try {
    let data = "";
    for await (const chunk of req) {
      data += chunk;
      if (data.length > 4096) throw Error();
    }
    res.end(JSON.stringify(await run(JSON.parse(data))));
  } catch {
    res.writeHead(409).end();
  }
});
server.listen("build/solana.sock", () => console.log("Local Solana ready"));
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => server.close());
