import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 2,
  connectionTimeoutMillis: 2500,
  query_timeout: 2500,
});

export async function GET() {
  try {
    await pool.query('SELECT 1 FROM "User" LIMIT 0');
    return Response.json({ ready: true });
  } catch {
    return Response.json({ ready: false }, { status: 503 });
  }
}
