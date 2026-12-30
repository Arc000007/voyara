import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// A passed route means a specific assertion in this run, not full feature coverage.
export function releaseMatrix(asserted = new Set()) {
  const root = new URL("../src/app/", import.meta.url);
  const files = readdirSync(root, {
    recursive: true,
  });
  const routes = files
    .filter((file) => /(^|\/)(page\.tsx|route\.ts)$/.test(file))
    .flatMap((file) => {
      const path = "/" + file.replace(/(^|\/)(page\.tsx|route\.ts)$/, "");
      if (file.endsWith("page.tsx")) return ["GET " + path];
      const source = readFileSync(new URL(file, root), "utf8");
      const methods = Array.from(
        source.matchAll(
          /^export\s+(?:async\s+function|function|const)\s+(GET|POST|PUT|PATCH|HEAD|DELETE|OPTIONS)\b/gm,
        ),
        (match) => match[1],
      );
      if (!methods.length) throw Error("Review route exports for " + path);
      return methods.map((method) => method + " " + path);
    })
    .sort();
  const report = {
    suite: "readiness-browser",
    checked: routes.filter((path) => asserted.has(path)),
    unchecked: routes.filter((path) => !asserted.has(path)),
  };
  console.log(JSON.stringify(report));
  return report;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) releaseMatrix();
