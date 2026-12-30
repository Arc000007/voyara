CREATE TABLE "Dispute" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 booking uuid UNIQUE NOT NULL REFERENCES "Booking"(id) ON DELETE CASCADE,
 vendor uuid NOT NULL REFERENCES "Vendor"(id) ON DELETE CASCADE,
 reason text NOT NULL, policy text NOT NULL,
 amount integer NOT NULL CHECK(amount>0), created timestamptz NOT NULL DEFAULT now(),
 resolved timestamptz, decision text, refund integer, payout integer,
 CHECK ((resolved IS NULL AND decision IS NULL AND refund IS NULL AND payout IS NULL)
 OR (resolved IS NOT NULL AND decision IS NOT NULL AND refund IS NOT NULL AND payout IS NOT NULL AND refund>=0 AND payout>=0 AND refund+payout=amount))
);
CREATE TABLE "Evidence" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 dispute uuid REFERENCES "Dispute"(id) ON DELETE CASCADE,
 complaint uuid REFERENCES "Complaint"(id) ON DELETE CASCADE,
 incident uuid REFERENCES "Incident"(id) ON DELETE CASCADE,
 owner uuid NOT NULL REFERENCES "User"(id) ON DELETE CASCADE, image bytea NOT NULL,
 created timestamptz NOT NULL DEFAULT now(),
 CHECK(num_nonnulls(dispute,complaint,incident)=1),
 UNIQUE(dispute,owner), UNIQUE(complaint,owner), UNIQUE(incident,owner)
);
CREATE TABLE "AlertRead" (
 owner uuid NOT NULL REFERENCES "User"(id) ON DELETE CASCADE, event text NOT NULL,
 created timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner,event)
);
