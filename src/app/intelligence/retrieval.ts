import { Pool } from "pg";
import { z } from "zod";
import { db, digest } from "../identity";
import { places } from "../places";
export const store = new Pool({
  host: "127.0.0.1",
  port: Number(process.env.VOYARA_VECTOR_PORT || 5434),
  user: "postgres",
  password: process.env.VECTOR_PASSWORD,
  database: "knowledge",
  max: 4,
  connectionTimeoutMillis: 2000,
  query_timeout: 4000,
});
export type Source = {
  id: string;
  title: string;
  body: string;
  destination: string;
  url: string;
};
export const enabled = () => process.env.VOYARA_FREE_TIERS_CONFIRMED === "yes";
export function providers() {
  return {
    groq: enabled() && !!process.env.GROQ_API_KEY,
    gemini: enabled() && !!process.env.GEMINI_API_KEY,
  };
}
export async function corpus() {
  const documents = places.map(([name, country, , tag, body]) => ({
    title: name + " · " + country + " · " + tag,
    body,
    destination: name,
    url: "/discover?destination=" + encodeURIComponent(name),
  }));
  const directory = await db.query(
    'SELECT name AS title, description AS body,destination,website AS url FROM "Hotel" WHERE published AND website IS NOT NULL ORDER BY name',
  );
  return [...documents, ...directory.rows].map((d: Omit<Source, "id">) => ({
    ...d,
    id: digest(JSON.stringify(d)),
  }));
}
export async function quota() {
  const available =
    await store.query(`INSERT INTO quota(day,requests) VALUES(current_date,1)
 ON CONFLICT(day) DO UPDATE SET requests=quota.requests+1 WHERE quota.requests<20 RETURNING requests`);
  return Boolean(available.rowCount);
}
async function embed(texts: string[]) {
  if (!providers().gemini) throw Error("No free project");
  const model = "models/gemini-embedding-2";
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/" +
      model +
      ":batchEmbedContents",
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY!,
      },
      body: JSON.stringify({
        requests: texts.map((text) => ({
          model,
          content: { parts: [{ text }] },
          outputDimensionality: 768,
        })),
      }),
      signal: AbortSignal.timeout(18000),
    },
  );
  if (!response.ok) throw Error("Embedding unavailable");
  return z
    .object({
      embeddings: z
        .array(z.object({ values: z.array(z.number()).length(768) }))
        .length(texts.length),
    })
    .parse(await response.json()).embeddings;
}
export async function retrieve(
  query: string,
  semantic: boolean,
  location: string,
) {
  const docs = await corpus();
  const ids = docs.map((d) => d.id);
  const ready = new Set(
    (
      await store.query(
        "SELECT id FROM documents WHERE embedding IS NOT NULL AND id=ANY($1)",
        [ids],
      )
    ).rows.map((r) => r.id),
  );
  const missing = docs.filter((d) => !ready.has(d.id));
  let vector: string | null = null;
  if (semantic) {
    try {
      const embeddings = await embed([
        "task: question answering | query: " + query,
        ...missing.map((d) => "title: " + d.title + " | text: " + d.body),
      ]);
      vector = JSON.stringify(embeddings[0].values);
      for (const [i, d] of missing.entries())
        await store.query(
          `INSERT INTO documents(id,title,body,destination,embedding) VALUES ($1,$2,$3,$4,$5::vector)
 ON CONFLICT(id) DO UPDATE SET embedding=EXCLUDED.embedding`,
          [
            d.id,
            d.title,
            d.body,
            d.destination,
            JSON.stringify(embeddings[i + 1].values),
          ],
        );
    } catch {
      vector = null;
    }
  }
  if (!vector)
    for (const d of missing)
      await store.query(
        "INSERT INTO documents(id,title,body,destination) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
        [d.id, d.title, d.body, d.destination],
      );
  const text = query.match(/[\p{L}\p{N}]+/gu)?.join(" OR ") || "";
  const results = await store.query(
    `WITH q AS (SELECT websearch_to_tsquery('english',$1) AS ts),
 lex AS (SELECT id,row_number() OVER(ORDER BY ts_rank(terms,q.ts) DESC,id) pos FROM documents,q WHERE id=ANY($2) AND terms @@ q.ts),
 sem AS (SELECT id,row_number() OVER(ORDER BY embedding <=> $3::vector,id) pos FROM documents WHERE id=ANY($2) AND embedding IS NOT NULL AND $3::vector IS NOT NULL ORDER BY pos LIMIT 5)
 SELECT id FROM lex FULL JOIN sem USING(id) ORDER BY coalesce(1.0/(60+lex.pos),0)+coalesce(1.0/(60+sem.pos),0) DESC,id LIMIT 4`,
    [
      text,
      docs
        .filter((d) => !location || d.destination === location)
        .map((d) => d.id),
      vector,
    ],
  );
  const hits: Source[] = results.rows.map((row) =>
    docs.find((d) => d.id === row.id)!,
  );
  return { hits, hybrid: Boolean(vector) };
}
