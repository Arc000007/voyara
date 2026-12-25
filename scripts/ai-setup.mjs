import { randomBytes } from "node:crypto";
import { readFileSync, appendFileSync, writeFileSync } from "node:fs";
if (!/^VECTOR_PASSWORD=.+/m.test(readFileSync(".env", "utf8")))
  appendFileSync(
    ".env",
    "\nVECTOR_PASSWORD=" + randomBytes(24).toString("hex") + "\n",
  );
try {
  writeFileSync(
    ".env.local",
    "GROQ_API_KEY=\nGEMINI_API_KEY=\nVOYARA_FREE_TIERS_CONFIRMED=no\n",
    { flag: "wx", mode: 0o600 },
  );
} catch (e) {
  if (e.code !== "EEXIST") throw e;
}
