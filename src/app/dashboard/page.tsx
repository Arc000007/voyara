import Link from "next/link";
import { account } from "../identity";
import { redirect } from "next/navigation";
export default async function Dashboard() {
  const user = await account();
  if (user?.role !== "USER") redirect("/login");
  return (
    <main className="portal">
      <section>
        <Link className="brand" href="/">
          Voyara
        </Link>
        <div>
          <h1>Your travels</h1>
          <p>Signed in as {user.email}</p>
          <Link className="primary" href="/#places">
            Explore destinations
          </Link>
        </div>
        <form action="/auth/logout" method="post">
          <button>Sign out</button>
        </form>
      </section>
      <div className="photo" />
    </main>
  );
}
