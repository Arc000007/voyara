import assert from "node:assert/strict";
import { createRequire } from "node:module";
const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

export async function audit(page, screen) {
  await page.addScriptTag({ path: axePath });
  const report = await page.evaluate(async () => {
    const { violations, incomplete } = await window.axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
    });
    return {
      manual: incomplete.map((r) => r.id),
      issues: violations.map((r) => ({
        rule: r.id,
        impact: r.impact,
        count: r.nodes.length,
        example: r.nodes[0].target,
      })),
    };
  });
  console.log(JSON.stringify({ screen, ...report }));
  return report.issues.length;
}

export async function sample(origin) {
  assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
  const paths = ["/", "/discover", "/login", "/admin/login", "/api/health"];
  const times = paths.map(() => []);
  await Promise.all(
    Array.from({ length: 10 }, async (_, client) => {
      for (let step = 0; step < 20; step++) {
        const i = (step + client) % paths.length;
        const start = performance.now();
        const response = await fetch(origin + paths[i], {
          redirect: "error",
          signal: AbortSignal.timeout(10000),
        });
        assert.equal(response.status, 200, paths[i]);
        if (i === 4) assert.deepEqual(await response.json(), { ready: true });
        else assert.match(await response.text(), /<main\b/);
        times[i].push(Math.ceil(performance.now() - start));
      }
    }),
  );
  times.forEach((values, i) => {
    values.sort((a, b) => a - b);
    console.log(
      JSON.stringify({
        path: paths[i],
        clients: 10,
        requests: values.length,
        p95ms: values[Math.ceil(values.length * 0.95) - 1],
      }),
    );
  });
}
