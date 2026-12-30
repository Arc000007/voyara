CREATE TABLE "Complaint" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner uuid NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
 officer uuid, created timestamptz NOT NULL DEFAULT now(),
 category text NOT NULL, priority text NOT NULL, description text NOT NULL,
 location text NOT NULL, contact text NOT NULL, evidence text NOT NULL,
 state text NOT NULL DEFAULT 'Submitted' CHECK(state IN ('Submitted','Assigned','Accepted','Escalated','Rejected','Closed')),
 history jsonb NOT NULL DEFAULT '[]', receipt text,
 CHECK(owner<>officer)
);
CREATE INDEX "Complaint_owner_idx" ON "Complaint"(owner);
CREATE INDEX "Complaint_officer_idx" ON "Complaint"(officer);
