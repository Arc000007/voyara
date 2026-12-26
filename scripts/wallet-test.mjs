import assert from "node:assert/strict";
import { Wallet, getBytes } from "ethers";
import { generateKeyPairSync, sign } from "node:crypto";
import bs58 from "bs58";

export async function testWallets(origin, page, other, admin) {
  const eth = Wallet.createRandom(),
    sol = generateKeyPairSync("ed25519");
  const address = bs58.encode(
    sol.publicKey.export({ format: "der", type: "spki" }).subarray(-32),
  );
  const post = (p, data) =>
    p.request.post(origin + "/api/wallet", { headers: { origin }, data });
  const challenge = {
    action: "challenge",
    network: "EVM",
    address: eth.address,
  };
  assert.equal((await post(admin, challenge)).status(), 403);
  const { message } = await (await post(page, challenge)).json();
  const proof = {
    action: "verify",
    network: "EVM",
    signature: await eth.signMessage(message),
  };
  assert.equal((await post(other, proof)).status(), 403);
  assert.equal((await post(page, proof)).status(), 200);
  assert.equal((await post(page, proof)).status(), 403);
  const duplicate = await (await post(other, challenge)).json();
  assert.equal(
    (
      await post(other, {
        ...proof,
        signature: await eth.signMessage(duplicate.message),
      })
    ).status(),
    409,
  );
  await post(page, { action: "unlink", network: "EVM" });
  await page.exposeFunction("testEthSign", (data) =>
    eth.signMessage(getBytes(data)),
  );
  await page.exposeFunction("testSolSign", (data) =>
    Array.from(sign(null, Buffer.from(data), sol.privateKey)),
  );
  await page.addInitScript(
    ({ address, evm }) => {
      window.ethereum = {
        request: async ({ method, params }) => {
          if (method === "eth_chainId") return window.chain ?? "0x1";
          if (method === "eth_requestAccounts") {
            if (window.cancelWallet) throw { code: 4001 };
            return [evm];
          }
          if (method === "personal_sign") return window.testEthSign(params[0]);
          if (method === "eth_getBalance") return "0xde0b6b3a7640000";
          throw Error("Unexpected wallet method");
        },
      };
      const provider = {
        connect: async () => ({ publicKey: address }),
        signMessage: async (bytes) => ({
          signature: new Uint8Array(await window.testSolSign([...bytes])),
        }),
      };
      window.phantom = { solana: provider };
      window.solflare = {
        publicKey: address,
        connect: async () => {},
        signMessage: async (data) =>
          (await provider.signMessage(data)).signature,
      };
    },
    { address, evm: eth.address },
  );
  await page.reload();
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const see = (text) =>
    page.getByText(text, { exact: false }).first().waitFor();
  await click("Connect EVM");
  await see("31337");
  await page.evaluate(() => {
    window.chain = "0x7a69";
    window.cancelWallet = true;
  });
  await click("Connect EVM");
  await see("Request cancelled.");
  await page.evaluate(() => {
    window.cancelWallet = false;
  });
  await click("Connect EVM");
  await see(eth.address);
  await click("Balance");
  await see("1.0 test ETH");
  await click("Unlink");
  await see("Unlinked from Voyara");
  for (const brand of ["Phantom", "Solflare"]) {
    await click(brand);
    await see(address);
    if (process.env.SOLANA_LOCAL_GENESIS === "fixture") {
      await click("Balance");
      await see("1.5 test SOL");
    }
    await page.reload();
    await see(address);
    if (process.env.SOLANA_LOCAL_GENESIS === "fixture") {
      await click("Balance");
      await see("1.5 test SOL");
    }
    await click("Unlink");
    await see("Unlinked from Voyara");
  }
  console.log(
    "Wallet proof, role isolation, replay, duplicate, chain, balance and reconnect tests passed",
  );
}
