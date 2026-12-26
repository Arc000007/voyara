CREATE TABLE "Conversation" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner uuid NOT NULL REFERENCES "User"(id) ON UPDATE CASCADE ON DELETE CASCADE,
 turns jsonb NOT NULL, revision integer NOT NULL DEFAULT 1,
 updated timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "Conversation_owner_updated_idx" ON "Conversation"(owner,updated);
CREATE TABLE "Evaluation" (
 id serial PRIMARY KEY, created timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 suite text NOT NULL, results jsonb NOT NULL
);
