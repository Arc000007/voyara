import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const read = path => readFileSync(path, "utf8").split("\n");
const phases = new Set(read("docs/roadmap.md").map(line => line.split("|")[1]?.trim()));
const lines = read("docs/audit/feature-parity.md");
const ids = new Set();
const files = new Set();
const linked = new Set();
for (const line of lines) {
  const [, id, phase, state, workflow, checks, evidence] = line.split("|").map(s => s.trim());
  if (/^V\d+$/.test(id)) {
    assert(!ids.has(id) && phases.has(phase) && workflow && checks && evidence, line);
    assert(["Missing", "Partial", "Implemented", "Verified"].includes(state), id);
    if (state === "Verified") assert(/https:\/\/|\]\(|#\d+/.test(evidence), id);
    ids.add(id);
  }
  if (id?.startsWith("`")) {
    assert(!files.has(id), id);
    files.add(id);
    for (const ref of phase.split(", ")) {
      assert(ids.has(ref), ref);
      linked.add(ref);
    }
  }
}
for (let i = 1; i <= 26; i++) assert(ids.has("V"+String(i).padStart(2,"0")));
assert.deepEqual(linked,ids);
assert.equal(files.size,112);
if(process.argv.includes("--release")) assert(!lines.some(s=>/^\| V\d+ \|/.test(s)&&!s.includes("| Verified |")), "Coverage still pending");
console.log(ids.size,"workflow groups mapped across",files.size,"original paths");
