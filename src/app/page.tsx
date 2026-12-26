import { cookies } from "next/headers";
import { account } from "./identity";
import Landing from "./landing";
export default async function Home() {
  const user = (await cookies()).has("voyara") ? await account() : null;
  return <Landing role={user?.role || ""} initial={user?.saved || []} />;
}
