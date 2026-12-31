import { request } from "node:http";
export type Visit = {
  ref: string;
  holder: string;
  start: number;
  end: number;
  contract: string;
  hash: string;
  trip: string;
  contact: string;
  destination: string;
};
type Proof = {
  remaining?: number;
  revoked?: boolean;
  status: "active" | "scheduled" | "expired" | "revoked";
  block: number;
  hash?: string;
  address?: string;
};
export type Replay = {
  ref: string;
  amount: number;
  vendor: string;
  payout: number;
  disputed: boolean;
};
export type Settlement = {
  ref: string;
  hash: string;
  block: number;
  address: string;
  refund: number;
  disputed: boolean;
  payout: number;
  deadline: number;
};
export function replayStay(replay: Replay) {
  return localRequest<Settlement>({ action: "replayStay", replay }, 45000);
}
export async function issuer(
  action: string,
  visit?: Partial<Visit>,
  previous?: Visit,
  accessZone = 1,
): Promise<Proof | null> {
  const publicFields = (v?: Partial<Visit>) =>
    v && {
      ref: v.ref,
      holder: v.holder,
      start: v.start,
      end: v.end,
      contract: v.contract,
      hash: v.hash,
    };
  return localRequest<Proof>(
    {
      action,
      accessZone,
      visit: publicFields(visit),
      previous: publicFields(previous),
    },
    12000,
  );
}
export function localRequest<T>(
  payload: object,
  timeout: number,
  socket: "issuer" | "solana" = "issuer",
): Promise<T | null> {
  return new Promise((resolve) => {
    const req = request(
      {
        socketPath: process.cwd() + "/chains/build/" + socket + ".sock",
        method: "POST",
        timeout,
      },
      (res) => {
        let data = "";
        res.on("data", (v) => (data += v));
        res.on("error", () => resolve(null));
        res.on("end", () => {
          try {
            resolve(res.statusCode === 200 ? JSON.parse(data) : null);
          } catch {
            resolve(null);
          }
        });
      },
    );
    req.on("timeout", () => req.destroy());
    req.on("error", () => resolve(null));
    req.end(JSON.stringify(payload));
  });
}
