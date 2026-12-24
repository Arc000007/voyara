import "dotenv/config";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
const base = "http://127.0.0.1:8080";
const origin = "http://127.0.0.1:3000";
export async function operator() {
  const response = await fetch(
    base + "/realms/master/protocol/openid-connect/token",
    {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "password",
        client_id: "admin-cli",
        username: "local_operator",
        password: process.env.KC_PASSWORD,
      }),
    },
  );
  if (!response.ok) throw Error("Local Keycloak operator unavailable");
  const token = (await response.json()).access_token;
  return async function api(path, method = "GET", body) {
    const r = await fetch(base + "/admin/realms" + path, {
      method,
      headers: {
        authorization: "Bearer " + token,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!r.ok)
      throw Error(
        method +
          " " +
          path +
          " " +
          r.status +
          " " +
          (await r.text()).slice(0, 180),
      );
    if (method === "GET") return r.json();
  };
}
export async function provision(api, email, password) {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    throw Error("Supply an administrator email");
  await api("/voyara-admin/users", "POST", {
    username: email,
    email,
    firstName: "Voyara",
    lastName: "Administrator",
    emailVerified: true,
    enabled: true,
    requiredActions: ["UPDATE_PASSWORD", "CONFIGURE_TOTP"],
    credentials: [{ type: "password", value: password, temporary: true }],
  });
}
async function configure(api, admin) {
  const realm = admin ? "voyara-admin" : "voyara";
  const path = "/" + realm;
  if (!(await api("")).some((r) => r.realm === realm))
    await api("", "POST", { realm, enabled: true });
  const settings = {
    displayName: admin ? "Voyara Admin" : "Voyara",
    loginTheme: "voyara",
    registrationAllowed: !admin,
    registrationEmailAsUsername: true,
    resetPasswordAllowed: !admin,
    verifyEmail: !admin,
    rememberMe: !admin,
    bruteForceProtected: true,
    passwordPolicy: "length(12)",
    ssoSessionIdleTimeout: admin ? 900 : 3600,
    ssoSessionMaxLifespan: admin ? 28800 : 86400,
  };
  if (admin) {
    const flow = "Voyara MFA";
    const flows = path + "/authentication/flows/";
    if (
      !(await api(path + "/authentication/flows")).some((f) => f.alias === flow)
    )
      await api(flows + "browser/copy", "POST", { newName: flow });
    const endpoint = flows + encodeURIComponent(flow) + "/executions";
    const executions = await api(endpoint);
    const otp = executions.find((e) => e.providerId === "auth-otp-form");
    if (!otp) throw Error("OTP step missing");
    const conditional = executions.findLast(
      (e) =>
        e.authenticationFlow &&
        e.level === otp.level - 1 &&
        executions.indexOf(e) < executions.indexOf(otp),
    );
    if (!conditional) throw Error("MFA flow missing");
    for (const e of [conditional, otp])
      if (e.requirement !== "REQUIRED")
        await api(endpoint, "PUT", { ...e, requirement: "REQUIRED" });
    settings.browserFlow = flow;
  }
  await api(path, "PUT", settings);
  const clients = path + "/clients";
  const existing = (await api(clients + "?clientId=voyara-web"))[0];
  const client = {
    clientId: "voyara-web",
    name: "Voyara",
    protocol: "openid-connect",
    publicClient: true,
    standardFlowEnabled: true,
    directAccessGrantsEnabled: false,
    redirectUris: [origin + "/auth/callback"],
    attributes: {
      "pkce.code.challenge.method": "S256",
      "post.logout.redirect.uris": origin + "/",
    },
  };
  if (existing) await api(clients + "/" + existing.id, "PUT", client);
  else await api(clients, "POST", client);
  console.log(realm, "ready");
}
if (
  process.argv[1] === new URL(import.meta.url).pathname.replaceAll("%20", " ")
) {
  const api = await operator();
  if (process.argv[2]) {
    const password = randomBytes(22).toString("base64url");
    await provision(api, process.argv[2], password);
    writeFileSync(".env.admin-" + Date.now(), password, {
      mode: 0o600,
      flag: "wx",
    });
    console.log(
      "Temporary password saved in a private .env.admin-* file. Delete after setup.",
    );
  } else {
    await configure(api, false);
    await configure(api, true);
  }
}
