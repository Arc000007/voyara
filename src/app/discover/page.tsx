import Link from "next/link";
import { Stays } from "../stays";
import { account } from "../identity";
import { redirect } from "next/navigation";
import type { Props } from "../board";
import Theme from "../board-theme";
import "../board.css";
export default async function Discover({ searchParams }: Props) {
  const params = await searchParams;
  const user = await account();
  if (user?.role === "USER")
    redirect(
      "/dashboard?" + new URLSearchParams({ ...params, section: "Stays" }),
    );
  return (
    <div className="board" style={{ display: "block" }}>
      <main>
        <div className="bar">
          <div>
            <Link href="/" className="brand">
              Voyara
            </Link>
          </div>
          <Theme />
          <Link href={user ? "/admin/dashboard" : "/login"}>
            {user ? "Administration" : "Sign in"}
          </Link>
        </div>
        <h1>Discover stays</h1>
        <Stays params={params} admin={false} guest />
      </main>
    </div>
  );
}
