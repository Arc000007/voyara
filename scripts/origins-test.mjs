import assert from "node:assert/strict";
import { serviceOrigins } from "../src/app/origins.ts";
assert.equal(serviceOrigins().secure, false);
const app = "https://travel.example",
  id = "https://login.example";
assert.deepEqual(serviceOrigins(app, id), {
  origin: app,
  issuer: id,
  secure: true,
});
for (const value of [
  "http://travel.example",
  "https://travel.example/other",
  "https://name@travel.example",
  "https://travel.example#x",
  "null",
  "http://127.0.0.1:3000",
]) {
  assert.throws(() => serviceOrigins(value, id));
  assert.throws(() => serviceOrigins(app, value));
}
console.log("Service origin checks passed");
