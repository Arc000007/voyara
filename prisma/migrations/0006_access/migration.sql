CREATE TYPE "Duty" AS ENUM ('VERIFIER','ISSUER','VENDOR','OPERATOR','OFFICER','AUDITOR');
ALTER TABLE "User"
 ADD COLUMN duty "Duty",
 ADD COLUMN zone text NOT NULL DEFAULT 'Asia/Kolkata',
 ADD CONSTRAINT traveller_duty CHECK (duty IS NULL OR (role='USER' AND status='ACTIVE'));
ALTER TABLE "Session" ADD COLUMN handle uuid NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX "Session_handle_key" ON "Session"(handle);
