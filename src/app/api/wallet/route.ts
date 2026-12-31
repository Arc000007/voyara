import { randomUUID, createPublicKey, verify } from "node:crypto";
import { getAddress, verifyMessage, ZeroAddress } from "ethers";
import bs58 from "bs58";
import { account, db, origin } from "../../identity";

const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
function valid(
  network: string,
  address: string,
  message: string,
  signature: string,
) {
  try {
    if (network === "EVM") return verifyMessage(message, signature) === address;
    const key = createPublicKey({
      key: Buffer.concat([
        Buffer.from("302a300506032b6570032100", "hex"),
        bs58.decode(address),
      ]),
      format: "der",
      type: "spki",
    });
    return verify(null, Buffer.from(message), key, bs58.decode(signature));
  } catch {
    return false;
  }
}
export async function POST(req: Request) {
  if (req.headers.get("origin") !== origin) return fail("Invalid origin.", 403);
  const user = await account();
  if (user?.role !== "USER") return fail("Traveller sign-in required.", 403);
  const body = await req.json().catch(() => null);
  const { action, network, address, signature } = body ?? {};
  if (network !== "EVM" && network !== "Solana")
    return fail("Unsupported network.");
  const devnet = action === "devnetBalance";
  if ((action === "balance" || devnet) && network === "Solana") {
    const { rows } = await db.query(
      `SELECT address FROM "Wallet" WHERE owner=$1 AND network='Solana'`,
      [user.id],
    );
    if (!rows.length) return fail("Link a wallet first.");
    try {
      const rpc = async (method: string, params: string[] = []) => {
        const response = await fetch(
          devnet ? "https://api.devnet.solana.com" : "http://127.0.0.1:8899",
          {
            cache: "no-store",
            method: "POST",
            redirect: "error",
            signal: AbortSignal.timeout(devnet ? 8000 : 2000),
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
          },
        );
        const payload = await response.json();
        if (!response.ok || payload.error) throw Error();
        return payload.result;
      };
      const genesis = devnet
        ? "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG"
        : process.env.SOLANA_LOCAL_GENESIS;
      if (!genesis || (await rpc("getGenesisHash")) !== genesis)
        return fail(
          devnet
            ? "Devnet network mismatch. Address withheld."
            : "Start a matching local Solana validator to see balances.",
          409,
        );
      const balance = await rpc("getBalance", [rows[0].address]);
      if (!Number.isSafeInteger(balance?.value) || balance.value < 0)
        return fail("Balance unavailable.");
      return Response.json({ lamports: balance.value });
    } catch {
      return fail(
        devnet
          ? "Devnet unavailable. Retry later."
          : "Local validator unavailable.",
        503,
      );
    }
  }
  if (action === "unlink") {
    await db.query(
      `DELETE FROM "WalletChallenge" WHERE session IN (SELECT handle FROM "Session" WHERE "userId"=$1) AND network=$2`,
      [user.id, network],
    );
    await db.query('DELETE FROM "Wallet" WHERE owner=$1 AND network=$2', [
      user.id,
      network,
    ]);
    return Response.json({ ok: true });
  }
  if (action === "challenge") {
    let key: string;
    try {
      if (typeof address !== "string" || address.length > 48) throw Error();
      key = network === "EVM" ? getAddress(address) : address;
      if (
        network === "EVM"
          ? key === ZeroAddress || !key.startsWith("0x")
          : bs58.decode(key).length !== 32 ||
            key === "11111111111111111111111111111111"
      )
        throw Error();
    } catch {
      return fail("Invalid wallet address.");
    }
    const expires = new Date(Date.now() + 120000);
    const message = [
      origin,
      "Link this wallet to my Voyara traveller account.",
      "No payment or token approval.",
      network === "EVM"
        ? "EVM local chain 31337"
        : "Solana local test environment",
      key,
      "Request " + randomUUID(),
      "Expires " + expires.toISOString(),
    ].join("\n");
    await db.query(
      `INSERT INTO "WalletChallenge"(session,network,address,message,expires) VALUES($1,$2,$3,$4,$5)
 ON CONFLICT(session) DO UPDATE SET network=$2,address=$3,message=$4,expires=$5`,
      [user.handle, network, key, message, expires],
    );
    return Response.json({ message });
  }
  if (
    action !== "verify" ||
    typeof signature !== "string" ||
    signature.length > 150
  )
    return fail("Invalid proof.");
  const { rows } = await db.query(
    `DELETE FROM "WalletChallenge" WHERE session=$1 AND network=$2 AND expires>now() RETURNING address,message`,
    [user.handle, network],
  );
  const proof = rows[0];
  if (!proof || !valid(network, proof.address, proof.message, signature))
    return fail("Signature invalid or expired. Connect again.", 403);
  const saved = await db.query(
    `INSERT INTO "Wallet"(owner,network,address)
 SELECT u.id,$2,$3 FROM "User" u JOIN "Session" s ON s."userId"=u.id
 WHERE u.id=$1 AND u.status='ACTIVE' AND s.handle=$4 FOR SHARE OF u,s
 ON CONFLICT DO NOTHING RETURNING address`,
    [user.id, network, proof.address, user.handle],
  );
  if (!saved.rowCount)
    return fail("Wallet already linked. Unlink before replacing it.", 409);
  return Response.json({ address: proof.address });
}
