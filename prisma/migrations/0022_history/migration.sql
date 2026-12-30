CREATE TABLE "CrimeMonth" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 city text NOT NULL,
 period text NOT NULL CHECK (period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
 source text NOT NULL,
 license text NOT NULL,
 counts jsonb NOT NULL CHECK (jsonb_typeof(counts)='array' AND jsonb_array_length(counts)=9),
 published timestamptz NOT NULL DEFAULT now(),
 UNIQUE(city,period)
);
