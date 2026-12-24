import assert from "node:assert/strict";

async function read(port, path) {
  const response = await fetch("http://127.0.0.1:" + port + path, {
    signal: AbortSignal.timeout(5000),
  });
  assert.ok(response.ok, path + " returned " + response.status);
  return response.json();
}

assert.equal((await read(3000, "/api/health")).ready, true);
const realm = await read(8080, "/realms/voyara/.well-known/openid-configuration");
assert.equal(realm.issuer, "http://127.0.0.1:8080/realms/voyara");
assert.ok(Array.isArray((await read(8025, "/api/v1/messages")).messages));
console.log("App database, Voyara issuer and local inbox are reachable.");
