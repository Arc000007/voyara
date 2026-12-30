CREATE TABLE "Incident" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner uuid NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('Panic','Zone','Anomaly')),
 note text NOT NULL, location text,
 operator uuid, created timestamptz NOT NULL DEFAULT now(),
 acknowledged timestamptz, escalated timestamptz, resolved timestamptz,
 CHECK (owner<>operator)
);
CREATE UNIQUE INDEX "one_open_incident" ON "Incident"(owner) WHERE resolved IS NULL;
CREATE INDEX "Incident_operator_idx" ON "Incident"(operator);
