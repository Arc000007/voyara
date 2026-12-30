ALTER TABLE "Incident" ADD COLUMN delivered timestamptz;
CREATE TABLE "PublicBlock" (
 hotel uuid PRIMARY KEY REFERENCES "Hotel"(id) ON DELETE CASCADE,
 cid text NOT NULL
);
CREATE INDEX "PublicBlock_cid_idx" ON "PublicBlock"(cid);
