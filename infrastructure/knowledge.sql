CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE IF NOT EXISTS documents(
 id text PRIMARY KEY, title text NOT NULL, body text NOT NULL, destination text NOT NULL,
 terms tsvector GENERATED ALWAYS AS (to_tsvector('english', title||' '||body)) STORED,
 embedding vector(768)
);
CREATE TABLE IF NOT EXISTS runs (
 started timestamptz NOT NULL DEFAULT now(), mode text NOT NULL, ms integer NOT NULL, hits integer NOT NULL,
 tools text[] NOT NULL, calls integer NOT NULL
);
CREATE TABLE IF NOT EXISTS quota (
 day date PRIMARY KEY, requests int NOT NULL
);
