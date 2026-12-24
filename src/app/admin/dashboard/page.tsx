import Link from "next/link";
import { account, db } from "../../identity";
import { redirect } from "next/navigation";
export default async function Admin() {
  const user = await account();
  if (user?.role !== "ADMIN") redirect("/admin/login");
  const { rows } = await db.query(
    `SELECT count(*) FROM "User" WHERE role='USER' AND status='ACTIVE'`,
  );
  return (
    <main className="portal">
      <section>
        <Link href="/" className="brand">
          Voyara Admin
        </Link>
        <div>
          <h1>Operations</h1>
          <p>Signed in as {user.email}</p>
          <strong>Active travellers · {rows[0].count}</strong>
        </div>
        <form action="/auth/logout" method="post">
          <button>Sign out</button>
        </form>
      </section>
      <div className="photo city" />
    </main>
  );
}
