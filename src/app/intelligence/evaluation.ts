import { db } from "../identity";
import { retrieve } from "./retrieval";
import { resolveLocation } from "./memory";
import { nights } from "../dates";
import type { Report } from "./types";

export async function latest() {
  return (
    await db.query(
      'SELECT suite,created,results FROM "Evaluation" ORDER BY id DESC LIMIT 5',
    )
  ).rows;
}
export async function benchmark() {
  const results: Report["results"] = [];
  async function evaluate(name: string, test: () => Promise<boolean>) {
    const start = Date.now();
    let pass = false;
    try {
      pass = await test();
    } catch {
      /* Keep failed checks in the report. */
    }
    results.push({ name, pass, ms: Date.now() - start });
  }
  for (const [question, expected] of [
    ["Yasaka Pagoda", "Kyoto"],
    ["Eiffel Tower", "Paris"],
    ["Lake Beratan", "Bali"],
    ["Lago di Braies", "Dolomites"],
    ["painted houses", "Manarola"],
  ]) {
    await evaluate(
      "Top guide · " + expected,
      async () =>
        (await retrieve(question, false, "")).hits[0]?.destination === expected,
    );
  }
  await evaluate(
    "Follow-up retains destination",
    async () =>
      resolveLocation("Find hotels there", "", { location: "Kyoto" }) ===
      "Kyoto",
  );
  await evaluate(
    "Change destination",
    async () =>
      resolveLocation("Try Bali instead", "", { location: "Kyoto" }) === "Bali",
  );
  await evaluate(
    "Reject reversed dates",
    async () => nights("2100-01-05", "2100-01-01") === 0,
  );
  await evaluate("Citation isolation", async () => {
    const { hits } = await retrieve("Kyoto Paris", false, "Kyoto");
    return hits.length > 0 && hits.every((h) => h.destination === "Kyoto");
  });
  await db.query('INSERT INTO "Evaluation"(suite,results) VALUES($1,$2)', [
    "Local retrieval & routing",
    JSON.stringify(results),
  ]);
  return latest();
}
