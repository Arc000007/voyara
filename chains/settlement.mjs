import { ContractFactory, Wallet, parseEther, toQuantity } from "ethers";

// A local replay of a completed stay. No customer wallet or RPC input.
export async function settlementService(provider, signer, compiled) {
  if ((await provider.getNetwork()).chainId !== 31337n)
    throw Error("Expected local chain");
  async function deploy(name, ...args) {
    const { abi, evm } = compiled.contracts[name + ".sol"][name];
    const contract = await new ContractFactory(
      abi,
      evm.bytecode.object,
      signer,
    ).deploy(...args);
    await contract.waitForDeployment();
    return contract;
  }
  const registry = await deploy("SimpleVendorRegistry");
  const escrow = await deploy("StandaloneBookingEscrow", registry.target);
  async function participant() {
    const w = Wallet.createRandom().connect(provider);
    await provider.send("anvil_setBalance", [
      w.address,
      toQuantity(parseEther("1")),
    ]);
    return w;
  }
  const cases = new Map();
  return async ({ ref, amount, vendor, payout, disputed }) => {
    if (
      ![ref, vendor].every((s) => /^0x[0-9a-f]{64}$/.test(s)) ||
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      amount > 60000000 ||
      !Number.isSafeInteger(payout) ||
      payout < 0 ||
      payout > amount ||
      (!disputed && payout !== amount)
    )
      throw Error();
    if (!cases.has(ref)) {
      const guest = await participant(),
        seller = await participant();
      cases.set(ref, { guest, seller, amount, vendor, payout, disputed });
    }
    const c = cases.get(ref);
    if (
      c.payout !== payout ||
      c.disputed !== disputed ||
      c.amount !== amount ||
      c.vendor !== vendor
    )
      throw Error();
    const { guest, seller } = c;
    const key = ref;
    if ((await registry.idOf(seller.address)) === "0x" + "0".repeat(64))
      await (await registry.connect(seller).register(key)).wait();
    if (!(await registry.active(seller.address)))
      await (await registry.verify(key, true)).wait();
    const buyer = escrow.connect(guest);
    const state = async () => Number((await escrow.stays(ref)).state);
    if ((await state()) === 0)
      await (
        await buyer.fund(
          ref,
          seller.address,
          (await provider.getBlock("latest")).timestamp + 600,
          { value: BigInt(amount) },
        )
      ).wait();
    if ((await state()) === 1)
      await (await escrow.connect(seller).advance(ref, 2)).wait();
    if ((await state()) === 2) await (await buyer.advance(ref, 3)).wait();
    if ((await state()) === 3)
      await (
        await (disputed ? buyer.advance(ref, 4) : buyer.release(ref))
      ).wait();
    if (disputed && (await state()) === 4)
      await (await escrow.resolve(ref, BigInt(payout))).wait();
    const record = await escrow.stays(ref);
    const transitions = await escrow.queryFilter(
      escrow.filters.Transition(ref),
      0,
    );
    const settlements = await escrow.queryFilter(
      escrow.filters.Settlement(ref),
      0,
    );
    if (
      record.state !== 5n ||
      record.amount !== BigInt(amount) ||
      record.guest !== guest.address ||
      record.vendor !== seller.address ||
      transitions.map((e) => e.args.state).join() !==
        (disputed ? "1,2,3,4,5" : "1,2,3,5") ||
      settlements.length !== 1
    )
      throw Error("Unexpected escrow history");
    for (const event of transitions) {
      const { args } = event;
      if (
        args.guest !== guest.address ||
        args.vendor !== seller.address ||
        args.amount !== record.amount
      )
        throw Error();
      const receipt = await provider.getTransactionReceipt(
        event.transactionHash,
      );
      if (receipt?.status !== 1 || receipt.to !== escrow.target) throw Error();
    }
    const [settled] = settlements;
    if (
      settled.args.refund !== BigInt(amount - payout) ||
      settled.args.payout !== BigInt(payout) ||
      settled.transactionHash !== transitions.at(-1).transactionHash
    )
      throw Error();
    return {
      ref,
      hash: settled.transactionHash,
      block: settled.blockNumber,
      address: escrow.target,
      payout,
      refund: amount - payout,
      disputed,
      deadline: Number(record.deadline),
    };
  };
}
