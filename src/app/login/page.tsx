import { Portal, type Params } from "../portal";
export default async function Login({ searchParams }: Params) {
  const { error, deletion } = await searchParams;
  return (
    <Portal admin={false} requested={deletion === "requested"} error={error} />
  );
}
