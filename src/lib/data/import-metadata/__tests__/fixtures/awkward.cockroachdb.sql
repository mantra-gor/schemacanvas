CREATE SCHEMA sales;
CREATE TYPE public.status AS ENUM ('new', 'it''s "x"', 'a,b');
CREATE TYPE sales.mood AS ENUM ('ok', 'bad');
CREATE TABLE people (
  id INT8 PRIMARY KEY DEFAULT unique_rowid(),
  "user Id" INT4 UNIQUE,
  name STRING(80) NOT NULL DEFAULT 'it''s "x" \ y',
  nick STRING COLLATE de,
  tags STRING[] DEFAULT ARRAY['a', 'b'],
  state public.status DEFAULT 'new',
  states public.status[],
  mood sales.mood,
  price DECIMAL(8,2) DEFAULT 0.5,
  amount DECIMAL,
  ratio FLOAT4, big FLOAT8,
  flag BOOL NOT NULL DEFAULT true,
  data BYTES DEFAULT b'\x00\xff',
  meta JSONB DEFAULT '{"a": 1}',
  uid UUID DEFAULT gen_random_uuid(),
  ip INET, geo GEOGRAPHY(POINT, 4326), shape GEOMETRY,
  created TIMESTAMPTZ DEFAULT now(),
  made TIMESTAMP(3), d DATE, t TIME, iv INTERVAL, bits VARBIT(5), v VECTOR(3), q TSVECTOR,
  seq INT8 GENERATED ALWAYS AS IDENTITY,
  total DECIMAL(8,2) AS (price * 2) STORED,
  low STRING AS (lower(name)) VIRTUAL,
  hidden INT8 NOT VISIBLE,
  CONSTRAINT price_ck CHECK (price > 0 AND name <> 'a;b'),
  INDEX name_idx (name DESC, price) STORING (amount),
  UNIQUE INDEX two (price, amount),
  INVERTED INDEX meta_inv (meta),
  INDEX part (price) WHERE price > 5,
  INDEX expr (lower(name)),
  INDEX hashed (created) USING HASH,
  FAMILY f1 (id, name), FAMILY f2 (data)
);
CREATE TABLE sales."Order Items" (
  a INT NOT NULL, b INT NOT NULL, c INT NOT NULL,
  person INT REFERENCES people(id) ON DELETE CASCADE ON UPDATE SET NULL,
  kind sales.mood,
  PRIMARY KEY (c, a, b)
);
CREATE TABLE notes (x INT, y INT, z INT, parent INT, note VARCHAR(20), ch CHAR(3), small SMALLINT, sr SERIAL,
  CONSTRAINT triple FOREIGN KEY (z, x, y) REFERENCES sales."Order Items" (c, a, b));
CREATE TABLE no_pk (n INT);
CREATE VIEW cheap AS SELECT p.id, p.price AS cost, count(*) AS n FROM people p JOIN notes ON notes.x = p.id GROUP BY p.id, p.price;
CREATE MATERIALIZED VIEW sales.mat AS SELECT id, cost FROM cheap;
CREATE INDEX mat_idx ON sales.mat (cost);
COMMENT ON TABLE people IS 'The "main" table; with \ and
newline';
COMMENT ON COLUMN people.name IS 'It''s "name"';
CREATE SEQUENCE s1;
