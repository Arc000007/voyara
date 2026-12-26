ALTER TABLE "Passport" ADD COLUMN proof text, ADD COLUMN deadline timestamp(3);
CREATE UNIQUE INDEX "Passport_proof_key" ON "Passport"(proof);
