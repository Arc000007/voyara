import { Portal, type Params } from "../portal";
export default async function Login({ searchParams }: Params) {
  return <Portal admin={false} error={(await searchParams).error} />;
}
