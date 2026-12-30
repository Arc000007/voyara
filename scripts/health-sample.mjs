import assert from "node:assert/strict";
const origin = process.env.PREVIEW_ORIGIN;
assert.match(origin ?? "", /^http:\/\/127\.0\.0\.1:\d+$/);
const down = process.argv.includes("--down");
const times = [];
for (let round = 0; round < (down ? 1 : 5); round++) {
  await Promise.all(
    Array.from({ length: down ? 1 : 4 }, async () => {
      const start = performance.now();
      const response = await fetch(origin + "/api/health", {
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      });
      assert.equal(response.status, down ? 503 : 200);
      assert.deepEqual(await response.json(), { ready: !down });
      times.push(Math.ceil(performance.now() - start));
    }),
  );
}
times.sort((a, b) => a - b);
console.log(
  JSON.stringify({
    check: down ? "outage" : "readiness",
    requests: times.length,
    p95ms: times[Math.ceil(times.length * 0.95) - 1],
  }),
);
