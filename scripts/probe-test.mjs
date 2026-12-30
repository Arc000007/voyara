import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const run = promisify(execFile);
let response;
const server = createServer((req, res) => {
  assert.equal(req.url, "/api/health");
  assert.equal(req.headers.authorization, undefined);
  res.writeHead(response[0], {
    "content-type": response[1],
    location: "/unexpected",
  });
  res.end(response[2]);
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const origin = "http://127.0.0.1:" + server.address().port;
async function check(ready) {
  const result = await run(process.execPath, ["scripts/readiness-probe.mjs"], {
    env: { VOYARA_ORIGIN: origin },
  }).catch((e) => e);
  assert.equal(result.code ?? 0, ready ? 0 : 1);
  const data = JSON.parse(result.stdout);
  assert.deepEqual(Object.keys(data), ["time", "ready", "status", "elapsedMs"]);
  assert.equal(data.ready, ready);
}
try {
  for (response of [
    [200, "application/json", '{"ready":true}'],
    [503, "application/json", '{"ready":true}'],
    [200, "application/json", '{"ready":false}'],
    [200, "text/html", "unavailable"],
    [200, "application/json", "invalid"],
    [302, "application/json", "{}"],
  ]) {
    await check(response[0] === 200 && response[2] === '{"ready":true}');
  }
} finally {
  server.close();
  await once(server, "close");
}
await check(false);
console.log(
  "Readiness, outage, redirect, malformed response and redaction passed",
);
