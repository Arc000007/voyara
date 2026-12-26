import { account } from "./identity";
import Landing from "./landing";
export default async function Home() {
  const user = await account();
  return <Landing role={user?.role || ""} initial={user?.saved || []} />;
}
