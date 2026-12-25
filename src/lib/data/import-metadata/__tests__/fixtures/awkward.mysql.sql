CREATE TABLE people (
  id int unsigned NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `userId` int UNIQUE,
  phone varchar(50) DEFAULT 'C:\\temp',
  nick varchar(50) DEFAULT 'say "hi"' COMMENT 'Shown as "nick"; it''s \\ optional\nsecond line',
  kind enum('it''s','5" pipe','a,b','back\\slash') DEFAULT '5" pipe',
  flags set('x','y') NOT NULL DEFAULT 'x,y',
  multi varchar(50) DEFAULT 'line 1\nline 2',
  email varchar(80) COLLATE utf8mb4_bin COMMENT 'plain',
  price decimal(8,2) unsigned DEFAULT '0.00',
  n tinyint(1) NOT NULL DEFAULT 1,
  big bigint unsigned,
  z int(5) unsigned zerofill,
  b bit(3) DEFAULT b'101',
  raw binary(4) DEFAULT 'ab',
  blobby mediumblob,
  body longtext,
  meta json DEFAULT (json_object('a', 'it''s')),
  uid char(36) CHARACTER SET ascii DEFAULT (uuid()),
  y year DEFAULT 2024,
  d date DEFAULT (curdate()),
  created timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated datetime(3) DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  touched timestamp NULL ON UPDATE CURRENT_TIMESTAMP,
  nothing varchar(10) DEFAULT NULL,
  blank varchar(10) DEFAULT '',
  word varchar(10) DEFAULT 'NULL',
  now_text varchar(30) DEFAULT 'CURRENT_TIMESTAMP',
  total int GENERATED ALWAYS AS (n * 2) STORED,
  virt int AS (n + 1),
  spot point NOT NULL SRID 4326,
  `a ``ticked`` "name"` int,
  hidden int INVISIBLE,
  CONSTRAINT email_ck CHECK (email LIKE '%@%' AND phone <> 'a\\b'),
  KEY nick_idx (nick(10)),
  KEY mixed (n, (lower(email))),
  UNIQUE KEY two (n DESC, big),
  FULLTEXT KEY body_ft (body),
  SPATIAL KEY spot_sp (spot)
) COMMENT 'The "main" table.\nSee C:\\docs\t(tab) – ümlaut 🎉';
CREATE TABLE `Order Items` (
  a int NOT NULL, b int NOT NULL, c int NOT NULL, `person Id` int unsigned, kind enum('it''s','5" pipe','a,b','back\\slash'), other enum('new','paid'),
  PRIMARY KEY (c, a, b),
  FOREIGN KEY (`person Id`) REFERENCES people(id) ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE TABLE `item notes` (
  id int AUTO_INCREMENT PRIMARY KEY, x int, y int, z int, parent int,
  CONSTRAINT `same rows` FOREIGN KEY (z, x, y) REFERENCES `Order Items` (c, a, b) ON DELETE RESTRICT,
  CONSTRAINT `note parent` FOREIGN KEY (parent) REFERENCES `item notes` (id) ON DELETE NO ACTION
);
CREATE TABLE parts (id int, at date NOT NULL, PRIMARY KEY (id, at)) PARTITION BY RANGE (year(at)) (PARTITION p0 VALUES LESS THAN (2020), PARTITION p1 VALUES LESS THAN MAXVALUE);
CREATE VIEW v AS SELECT id, nick, (SELECT count(*) FROM parts) AS n FROM people;
CREATE VIEW v2 AS SELECT v.*, p.email FROM v JOIN people p ON p.id = v.id;
