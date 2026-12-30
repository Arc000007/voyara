import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 2,
  connectionTimeoutMillis: 2500,
  query_timeout: 2500,
});

export async function GET() {
  try {
    await pool.query(
      'SELECT u.id,b.confirmation,t.itinerary,m.token,e.created,i.delivered,p.cid,w.enrollment,q.observed,c.counts FROM "User" u,"Booking" b,"Trip" t,"MarketTicket" m,"Evidence" e,"Incident" i,"PublicBlock" p,"Wallet" w,"DirectoryQuote" q,"CrimeMonth" c LIMIT 0',
    );
    return Response.json({ ready: true });
  } catch {
    return Response.json({ ready: false }, { status: 503 });
  }
}
