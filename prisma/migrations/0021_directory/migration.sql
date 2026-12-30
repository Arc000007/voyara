CREATE TABLE "DirectoryQuote" (
 hotel uuid PRIMARY KEY REFERENCES "Hotel"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 website text NOT NULL,
 arrival date NOT NULL,
 departure date NOT NULL,
 guests integer NOT NULL CHECK (guests BETWEEN 1 AND 20),
 total integer CHECK (total BETWEEN 1 AND 60000000),
 observed timestamptz NOT NULL,
 CHECK (departure-arrival BETWEEN 1 AND 60)
);
