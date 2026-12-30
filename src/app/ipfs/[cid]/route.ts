import { db } from "../../identity";
import { publicBlock } from "../../public-block";
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ cid: string }> },
) {
  const { cid } = await params;
  if (!/^bafkrei[a-z2-7]{52}$/.test(cid))
    return new Response(null, { status: 400 });
  const block = (
    await db.query('SELECT hotel FROM "PublicBlock" WHERE cid=$1', [cid])
  ).rows[0];
  if (!block) return new Response(null, { status: 404 });
  return publicBlock(block.hotel, cid, false);
}
