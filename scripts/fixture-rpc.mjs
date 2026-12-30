import { createServer } from "node:http";
import assert from "node:assert/strict";
assert.equal(process.env.TEST_PASSPORT, "1");
assert.equal(process.env.SOLANA_LOCAL_GENESIS, "fixture");
createServer(async (req, res) => {
  try {
    let data = "";
    for await (const part of req) {
      data += part;
      if (data.length > 2048) throw Error();
    }
    const { method, id } = JSON.parse(data);
    const result =
      method === "getGenesisHash"
        ? "fixture"
        : method === "getBalance"
          ? { value: 1500000000 }
          : null;
    res.end(JSON.stringify({ jsonrpc: "2.0", id, result }));
  } catch {
    res.writeHead(400).end();
  }
}).listen(8899, "127.0.0.1");
