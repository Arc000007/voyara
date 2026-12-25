ALTER TABLE "User" ADD COLUMN name text NOT NULL DEFAULT '', ADD COLUMN saved text[] NOT NULL DEFAULT '{}';
CREATE TABLE "Trip" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner uuid NOT NULL REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 destination text NOT NULL, start date NOT NULL, finish date NOT NULL CHECK (finish>=start), notes text NOT NULL
);
CREATE TABLE "Contact" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner uuid NOT NULL REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 name text NOT NULL, phone text NOT NULL
);
CREATE TABLE "Ticket" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner uuid NOT NULL REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 message text NOT NULL, reply text, created timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "Event" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner uuid NOT NULL REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 actor text NOT NULL, action text NOT NULL, created timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "Trip_owner_idx" ON "Trip"(owner);
CREATE INDEX "Contact_owner_idx" ON "Contact"(owner);
CREATE INDEX "Ticket_owner_idx" ON "Ticket"(owner);
CREATE INDEX "Event_owner_idx" ON "Event"(owner);
