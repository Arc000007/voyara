CREATE TABLE "Passport" (
 ref text PRIMARY KEY,
 owner uuid NOT NULL REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 trip uuid NOT NULL,
 contact uuid NOT NULL,
 destination text NOT NULL,
 holder text NOT NULL,
 start float8 NOT NULL,
 "end" float8 NOT NULL,
 contract text NOT NULL,
 hash text UNIQUE NOT NULL,
 created timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK ("end">start)
);
CREATE INDEX "Passport_owner_created_idx" ON "Passport"(owner,created);
