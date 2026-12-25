CREATE SCHEMA "My Schema";
CREATE SCHEMA audit;
CREATE TYPE pipe AS ENUM ('it''s', '5" pipe', 'a,b', 'back\slash', '{x}', '');
CREATE TYPE audit.pipe AS ENUM ('other');
CREATE TYPE "My Schema"."Money Amount" AS (amount numeric(12,2), "Currency Code" char(3), tags text[]);
CREATE DOMAIN positive AS integer DEFAULT 1 NOT NULL CHECK (VALUE > 0);
CREATE DOMAIN tiny AS positive CHECK (VALUE < 100);
CREATE DOMAIN labels AS varchar(20)[];
CREATE TABLE people (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "userId" int UNIQUE,
  phone text DEFAULT 'C:\temp',
  nick text DEFAULT 'say "hi"',
  meta jsonb DEFAULT '{"a": [1, 2]}'::jsonb,
  tags text[] DEFAULT '{}',
  matrix numeric(6,2)[][],
  kind pipe DEFAULT '5" pipe',
  kinds pipe[],
  other audit.pipe,
  raw bytea DEFAULT '\x00ff',
  multi text DEFAULT E'line 1\nline 2',
  email text,
  age positive,
  size tiny DEFAULT 5,
  labels labels,
  price "My Schema"."Money Amount",
  "from" point,
  area box,
  during tstzrange,
  span interval year to month,
  wait interval second(3),
  "at" time(3) with time zone DEFAULT CURRENT_TIME,
  flags bit varying(8),
  one "char",
  sys name,
  scaled numeric(5,-2),
  score double precision DEFAULT 'NaN',
  total numeric GENERATED ALWAYS AS (("userId" * 2)::numeric) STORED,
  "UPPER" varchar DEFAULT upper('x') COLLATE "C",
  "a ""quoted"" name" int,
  "naïve 🎉" text,
  CONSTRAINT phone_ck CHECK (phone ~ '^\d+$'),
  CONSTRAINT email_ck CHECK (email ~ '^[^@\s]+@[^@\s]+$' AND "userId" > 0)
);
CREATE UNIQUE INDEX people_lower ON people (lower(email));
CREATE UNIQUE INDEX people_mixed ON people (id, lower(nick));
CREATE UNIQUE INDEX people_active ON people (email) WHERE phone IS NOT NULL;
CREATE UNIQUE INDEX people_cover ON people (phone, nick DESC) INCLUDE (email, multi);
CREATE INDEX people_meta ON people USING gin (meta jsonb_path_ops);
CREATE INDEX people_hash ON people USING hash (email);
CREATE INDEX people_brin ON people USING brin (id);
CREATE INDEX people_where ON people USING gist ("from");
CREATE TABLE "User" (id serial PRIMARY KEY, "Name" text);
CREATE TABLE "user" (id bigserial PRIMARY KEY, name text, boss int REFERENCES "User"(id) ON DELETE SET NULL);
CREATE TABLE audit.people (id uuid DEFAULT gen_random_uuid(), "when" timestamp DEFAULT now(), PRIMARY KEY ("when", id));
CREATE TABLE "My Schema"."Order Items" (
  id bigserial, "person Id" int REFERENCES people(id) DEFERRABLE INITIALLY DEFERRED, a int, b int, c int,
  CONSTRAINT "Order Items PK" PRIMARY KEY (c, a, b),
  CONSTRAINT "same rows" FOREIGN KEY (b, a, c) REFERENCES "My Schema"."Order Items" (b, a, c) ON UPDATE CASCADE,
  UNIQUE ("person Id"), UNIQUE NULLS NOT DISTINCT (a, "person Id")
);
CREATE TABLE parts (id int, at date NOT NULL, person int REFERENCES people(id) ON DELETE CASCADE, PRIMARY KEY (id, at)) PARTITION BY RANGE (at);
CREATE TABLE parts_1 PARTITION OF parts FOR VALUES FROM ('2024-01-01') TO ('2025-01-01');
CREATE TABLE parts_2 PARTITION OF parts FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');
CREATE INDEX parts_person ON parts (person);
CREATE TABLE parent (id int, note text DEFAULT 'x');
CREATE TABLE child (extra int) INHERITS (parent);
CREATE UNLOGGED TABLE scratch (id int);
CREATE TABLE empty ();
CREATE TABLE late (id int);
INSERT INTO late VALUES (1);
ALTER TABLE late ADD COLUMN filled text NOT NULL DEFAULT 'a''b "c"';
ALTER TABLE late ADD COLUMN gone int;
ALTER TABLE late DROP COLUMN gone;
ALTER TABLE late ADD COLUMN "after" int;
ALTER TABLE late ADD CONSTRAINT late_ck CHECK (id > 0) NOT VALID;
CREATE VIEW v AS SELECT id, nick, (SELECT count(*) FROM audit.people) AS n FROM people;
CREATE VIEW audit.v2 AS SELECT v.*, u.name FROM public.v JOIN "user" u ON u.id = v.id;
CREATE MATERIALIZED VIEW mv AS SELECT kind, count(*) AS total FROM people GROUP BY kind;
CREATE UNIQUE INDEX mv_kind ON mv (kind);
COMMENT ON TABLE people IS E'The "main" table.\nSee C:\\docs\t(tab) – ümlaut 🎉';
COMMENT ON COLUMN people.nick IS E'Shown as "nick"; it''s \\ optional\nsecond line';
COMMENT ON COLUMN people.email IS 'plain';
COMMENT ON VIEW v IS 'A view';
COMMENT ON MATERIALIZED VIEW mv IS 'Counts';
