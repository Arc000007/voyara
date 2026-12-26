import assert from "node:assert/strict";
import {
  AccountRole,
  getU32Encoder,
  getU8Encoder,
  getI64Encoder,
} from "@solana/kit";
import { SYSTEM_PROGRAM_ADDRESS } from "@solana-program/system";
const codecs = {
  u8: getU8Encoder(),
  u32: getU32Encoder(),
  i64: getI64Encoder(),
};

export function instruction(idl, method, actor, peer, record, reference, args) {
  const def = idl.instructions.find((i) => i.name === method);
  const accounts = def.accounts.map((a) => {
    const signer = { actor, peer }[a.name];
    if (a.signer)
      return {
        address: signer.address,
        signer,
        role: a.writable
          ? AccountRole.WRITABLE_SIGNER
          : AccountRole.READONLY_SIGNER,
      };
    return {
      address: { record, system_program: SYSTEM_PROGRAM_ADDRESS }[a.name],
      role: a.writable ? AccountRole.WRITABLE : AccountRole.READONLY,
    };
  });
  const data = Buffer.concat([
    Buffer.from(def.discriminator),
    ...def.args.map(({ type, name }) => {
      if (typeof type === "string") return codecs[type].encode(args[name]);
      assert.equal(name, "reference");
      assert.deepEqual(type, { array: ["u8", 32] });
      assert.equal(reference.length, 32);
      return reference;
    }),
  ]);
  return { programAddress: idl.address, accounts, data };
}
