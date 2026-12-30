-- Bind review to one enrollment, even if a vendor reconnects the same address.
ALTER TABLE "Wallet" ADD COLUMN enrollment uuid NOT NULL DEFAULT gen_random_uuid();

-- Old reviews have no enrollment proof. Require a fresh review for payee display.
