import { Contract, getAddress } from "ethers";

// The server supplies the trusted deployment and private visit facts. Never
// accept either from the presentation being checked. RPC errors fail closed.
export async function inspectVisit(provider, deployment, visit) {
  if ((await provider.getNetwork()).chainId !== 31337n) return null;
  const { address, issuer } = deployment;
  const { hash, ref, holder, start, end } = visit;
  const receipt = await provider.getTransactionReceipt(hash);
  if (
    !receipt ||
    receipt.status !== 1 ||
    receipt.to !== getAddress(address) ||
    receipt.from !== getAddress(issuer) ||
    receipt.hash !== hash
  )
    return null;

  const block = await provider.getBlock(receipt.blockNumber);
  if (block?.hash !== receipt.blockHash) return null;
  const passport = new Contract(
    address,
    [
      "function issuer() view returns (address)",
      "function visits(bytes32) view returns (address holder,uint64 validFrom,uint64 expires,bool revoked)",
      "event Issued(bytes32 indexed ref,address indexed holder,uint64 validFrom,uint64 expires)",
    ],
    provider,
  );
  const events = receipt.logs
    .filter((log) => log.address === receipt.to)
    .map((log) => passport.interface.parseLog(log))
    .filter((event) => event?.name === "Issued");
  if (events.length !== 1) return null;

  const matches = (record) =>
    record.holder === getAddress(holder) &&
    record.validFrom === BigInt(start) &&
    record.expires === BigInt(end);
  if (events[0].args.ref !== ref || !matches(events[0].args)) return null;

  const latest = await provider.getBlock("latest");
  if (!latest || latest.number < block.number) return null;
  const at = { blockTag: latest.number };
  if ((await passport.issuer(at)) !== receipt.from) return null;
  const record = await passport.visits(ref, at);
  if (!matches(record)) return null;
  const status = record.revoked
    ? "revoked"
    : latest.timestamp >= end
      ? "expired"
      : latest.timestamp < start
        ? "scheduled"
        : "active";
  return { status, block: receipt.blockNumber, checkedAt: latest.number };
}
