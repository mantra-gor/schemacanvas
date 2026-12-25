CREATE TABLE people (
  id INTEGER PRIMARY KEY AUTOINCREMENT, -- the key
  "user Id" INT UNIQUE,
  [bracket col] TEXT DEFAULT 'it''s "x" \ y',
  `tick``ed` VARCHAR(20) COLLATE NOCASE NOT NULL DEFAULT '',
  price DECIMAL(8, 2) DEFAULT 0.5 CHECK (price >= 0),
  created TEXT DEFAULT CURRENT_TIMESTAMP,
  made TEXT DEFAULT (datetime('now', '-1 day')),
  total INT GENERATED ALWAYS AS (price * 2) STORED,
  notype,
  flag BOOLEAN NOT NULL DEFAULT TRUE,
  data BLOB DEFAULT x'00FF',
  neg INT DEFAULT -5,
  CONSTRAINT price_ck CHECK (price < 1000 AND "bracket col" <> 'a;b')
  /* last comment; with a semicolon */
) -- trailing comment
;
CREATE TABLE "Order Items" (
  a INT NOT NULL, b INT NOT NULL, c INT NOT NULL,
  person INT REFERENCES people ON DELETE CASCADE ON UPDATE SET NULL,
  note TEXT,
  PRIMARY KEY (c, a, b)
) WITHOUT ROWID;
CREATE TABLE notes (id INTEGER PRIMARY KEY, x INT, y INT, z INT, parent INT REFERENCES notes(id),
  CONSTRAINT triple FOREIGN KEY (z, x, y) REFERENCES "Order Items" (c, a, b)) STRICT;
CREATE TABLE sqlitex (id INT);
CREATE TABLE copied AS SELECT id, price, notype FROM people;
CREATE INDEX idx_note ON "Order Items" (note COLLATE NOCASE DESC, person); -- after index
CREATE UNIQUE INDEX "odd "" index" ON people ("user Id", price);
CREATE INDEX part ON people (price) WHERE price > 5;
CREATE INDEX expr ON people (lower([bracket col]));
CREATE VIEW cheap AS SELECT p.id, p.price AS cost, count(*) AS n FROM people p JOIN notes ON notes.id = p.id WHERE p.price < 5 GROUP BY 1;
CREATE VIEW named (first, second) AS SELECT id, cost FROM cheap;
CREATE TRIGGER trg AFTER INSERT ON people BEGIN UPDATE people SET price = 1 WHERE id = new.id; SELECT 'x;'; END;
CREATE VIRTUAL TABLE docs USING fts5(title, body UNINDEXED, tokenize = 'porter ascii');
CREATE VIRTUAL TABLE boxes USING rtree(id, minx, maxx);
ALTER TABLE sqlitex RENAME TO "re named";
ALTER TABLE "re named" ADD COLUMN extra TEXT DEFAULT 'z' REFERENCES people(id);
ALTER TABLE copied RENAME COLUMN price TO cost;
