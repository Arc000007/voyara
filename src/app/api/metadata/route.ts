import { publicBlock } from "../../public-block";
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  return publicBlock(params.get("hotel"), params.get("cid"), true);
}
