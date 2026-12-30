import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

// A passed route means a specific assertion in this run, not full feature coverage.
export function releaseMatrix(asserted = new Set()) {
  const files = readdirSync(new URL("../src/app/", import.meta.url), {
    recursive: true,
  });
  const routes = files
    .filter((file) => /(^|\/)(page\.tsx|route\.ts)$/.test(file))
    .map((file) => "/" + file.replace(/(^|\/)(page\.tsx|route\.ts)$/, ""))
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
