// One bounded probe for a scheduler. Never log response bodies, headers or URLs.
import { serviceOrigins } from "../src/app/origins.ts";
const { origin } = serviceOrigins(
  process.env.VOYARA_ORIGIN,
  process.env.VOYARA_IDENTITY_ORIGIN,
);
const started = performance.now();
let ready = false,
  status = 0;
try {
  const response = await fetch(origin + "/api/health", {
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  status = response.status;
  ready =
    status === 200 &&
    response.headers.get("content-type")?.startsWith("application/json") ===
      true &&
    (await response.json()).ready === true;
} catch {
  ready = false;
}
console.log(
  JSON.stringify({
    time: new Date().toISOString(),
    ready,
    status,
    elapsedMs: Math.round(performance.now() - started),
  }),
);
if (!ready) process.exitCode = 1;
