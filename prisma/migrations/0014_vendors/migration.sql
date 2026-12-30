CREATE TABLE "Vendor" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner uuid NOT NULL UNIQUE REFERENCES "User"(id) ON DELETE CASCADE,
 hotel uuid NOT NULL REFERENCES "Hotel"(id),
 brand text NOT NULL, identity text NOT NULL, description text NOT NULL,
 state text NOT NULL DEFAULT 'Pending' CHECK(state IN ('Pending','Verified','Suspended')),
 history jsonb NOT NULL DEFAULT '[]', verified timestamptz
);
CREATE UNIQUE INDEX "verified_property" ON "Vendor"(hotel) WHERE state='Verified';
CREATE TABLE "Rating" (
 booking uuid PRIMARY KEY REFERENCES "Booking"(id) ON DELETE CASCADE,
 vendor uuid NOT NULL REFERENCES "Vendor"(id) ON DELETE CASCADE,
 stars integer NOT NULL CHECK(stars BETWEEN 1 AND 5)
);
CREATE INDEX "Rating_vendor_idx" ON "Rating"(vendor);
