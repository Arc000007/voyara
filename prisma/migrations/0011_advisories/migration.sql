CREATE TABLE "Advisory" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 city text NOT NULL, sector text NOT NULL, category text NOT NULL,
 headline text NOT NULL, source text NOT NULL,
 critical boolean NOT NULL, reported timestamptz NOT NULL,
 published timestamptz NOT NULL DEFAULT now(),
 withdrawn timestamptz, author uuid NOT NULL,
 UNIQUE(city, source, headline)
);
CREATE INDEX "Advisory_reported_idx" ON "Advisory"(reported);
