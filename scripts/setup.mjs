import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";

const secret = () => randomBytes(24).toString("hex");
const app = secret();
const env = [
  "DB_ROOT_PASSWORD=" + secret(),
  "APP_PASSWORD=" + app,
  "IDENTITY_PASSWORD=" + secret(),
  "KC_PASSWORD=" + secret(),
  "DATABASE_URL=postgresql://voyara:" + app + "@127.0.0.1:5432/voyara",
  "NEXT_TELEMETRY_DISABLED=1",
];
try {
  writeFileSync(".env", env.join("\n") + "\n", { flag: "wx", mode: 0o600 });
  console.log("Created local .env");
} catch (error) {
  if (error.code !== "EEXIST") throw error;
  console.log("Keeping existing .env");
}
await import("./ai-setup.mjs");
