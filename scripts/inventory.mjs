import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const read = (file) =>
  readFileSync(new URL("../" + file, import.meta.url), "utf8");
const digest = (text) => createHash("sha256").update(text).digest("hex");
function npm(root) {
  const content = read(root + "package-lock.json");
  const { packages } = JSON.parse(content);
  const manifest = JSON.parse(read(root + "package.json"));
  for (const group of ["dependencies", "devDependencies"]) {
    assert.deepEqual(
      packages[""][group],
      manifest[group],
      "Manifest and lock differ",
    );
    for (const name of Object.keys(manifest[group] ?? {})) {
      assert.ok(
        packages["node_modules/" + name]?.version,
        "Missing dependency " + name,
      );
    }
  }
  const entries = Object.entries(packages)
    .filter(([key]) => key)
    .map(([key, pkg]) => {
      const name = pkg.name ?? key.split("node_modules/").at(-1);
      assert.match(name, /^(?:@[\w.-]+\/)?[\w.-]+$/);
      assert.match(pkg.version, /^[\w.+-]+$/);
      return name + "@" + pkg.version;
    });
  return { sha256: digest(content), packages: [...new Set(entries)].sort() };
}
const cargo = read("chains/Cargo.lock");
const crates = cargo
  .split("[[package]]")
  .slice(1)
  .map((entry) => {
    const name = entry.match(/^name = "([\w-]+)"/m)?.[1];
    const version = entry.match(/^version = "([\w.+-]+)"/m)?.[1];
    assert.ok(name && version, "Invalid crate metadata");
    return name + "@" + version;
  })
  .sort();
const compose = read("compose.yaml");
const images = [...compose.matchAll(/^    image: ([a-zA-Z0-9./_:-]+)$/gm)].map(
  (m) => m[1],
);
assert.ok(
  images.length === 4 &&
    images.every((s) => s.includes(":") && !s.endsWith(":latest")),
);
const validator = read("chains/tests/validator.sh").match(
  /node:[\w.-]+@sha256:[a-f0-9]{64}/,
)?.[0];
assert.ok(validator);
const sources = {
  app: npm(""),
  chains: npm("chains/"),
  rust: { sha256: digest(cargo), packages: crates },
  images: [...images, validator].sort(),
};
console.log(
  JSON.stringify(
    process.argv.includes("--full")
      ? sources
      : {
          inventory: digest(JSON.stringify(sources)),
          app: sources.app.packages.length,
          chains: sources.chains.packages.length,
          rust: crates.length,
          images: sources.images.length,
        },
  ),
);
