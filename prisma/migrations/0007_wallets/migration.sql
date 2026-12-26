CREATE TABLE "Wallet" (
  owner uuid NOT NULL REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  network text NOT NULL CHECK(network IN ('EVM','Solana')),
  address text NOT NULL,
  PRIMARY KEY(owner,network),
  UNIQUE(network,address)
);
CREATE TABLE "WalletChallenge" (
  session uuid PRIMARY KEY REFERENCES "Session"(handle) ON DELETE CASCADE ON UPDATE CASCADE,
  message text NOT NULL,
  network text NOT NULL,
  address text NOT NULL,
  expires timestamp(3) NOT NULL
);
