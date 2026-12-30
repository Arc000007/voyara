// Recognize the two legacy envelopes locally. No personal field is returned.
export function rejection(input: string, now = Date.now()) {
  const unsupported = "Unsupported code. Ask for a fresh Voyara code.";
  if (input.length > 8192 || !input.trim().startsWith("{")) return unsupported;
  try {
    const record = JSON.parse(input);
    const present = (k: string) =>
      typeof record[k] === "string" && record[k].trim().length > 0;
    if (!present("id") || !present("idNumber")) return unsupported;
    const short = ["name", "validUntil", "txHash"],
      long = ["fullName", "visitEndDate", "transactionHash"];
    const layouts = [short, long].filter((keys) => keys.every(present));
    if (layouts.length !== 1) return unsupported;
    const date = record[layouts[0][1]];
    const expired = Number.isFinite(Date.parse(date)) && Date.parse(date) < now;
    return (
      "Legacy " +
      (layouts[0] === short ? "ID" : "visit") +
      " recognized. " +
      (expired ? "The stated expiry has passed. " : "") +
      "Unverified. Ask for a fresh Voyara code."
    );
  } catch {
    return unsupported;
  }
}
