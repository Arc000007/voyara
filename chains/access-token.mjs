import { createAddressWithSeed, generateKeyPairSigner } from "@solana/kit";
import {
  getCreateAccountWithSeedInstruction,
  getCreateAccountInstruction,
} from "@solana-program/system";
import {
  TOKEN_PROGRAM_ADDRESS as programAddress,
  getMintSize,
  getTokenSize,
  getInitializeMint2Instruction,
  getInitializeAccount3Instruction,
  getMintToInstruction,
  getFreezeAccountInstruction,
  getSetAuthorityInstruction,
  AuthorityType,
} from "@solana-program/token";

// The account seed is public. The issuer must sign creation of the unique mint.
export async function accessToken(issuer, holder, record, rent) {
  const base = issuer.address,
    seed = record.slice(0, 32);
  const mint = await createAddressWithSeed({
    baseAddress: base,
    seed,
    programAddress,
  });
  const wallet = await generateKeyPairSigner(),
    token = wallet.address;
  const allocate = (size) => ({
    payer: issuer,
    space: BigInt(size),
    programAddress,
  });
  return {
    mint,
    token,
    instructions: [
      getCreateAccountWithSeedInstruction({
        ...allocate(getMintSize()),
        amount: await rent(BigInt(getMintSize())),
        newAccount: mint,
        baseAccount: issuer,
        base,
        seed,
      }),
      getInitializeMint2Instruction({
        mint,
        decimals: 0,
        mintAuthority: base,
        freezeAuthority: base,
      }),
      getCreateAccountInstruction({
        ...allocate(getTokenSize()),
        lamports: await rent(BigInt(getTokenSize())),
        newAccount: wallet,
      }),
      getInitializeAccount3Instruction({ account: token, mint, owner: holder }),
      getMintToInstruction({ mint, token, mintAuthority: issuer, amount: 1n }),
      getFreezeAccountInstruction({ mint, account: token, owner: issuer }),
      ...[AuthorityType.MintTokens, AuthorityType.FreezeAccount].map(
        (authorityType) =>
          getSetAuthorityInstruction({
            owned: mint,
            owner: issuer,
            authorityType,
            newAuthority: null,
          }),
      ),
    ],
  };
}
