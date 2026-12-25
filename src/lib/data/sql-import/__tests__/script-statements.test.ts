import { describe, expect, it } from 'vitest';
import { DatabaseType } from '@/lib/domain/database-type';
import { importScript } from './describe-diagram';

const {
    POSTGRESQL,
    COCKROACHDB,
    MYSQL,
    MARIADB,
    SQL_SERVER,
    ORACLE,
    SNOWFLAKE,
    SQLITE,
    CLICKHOUSE,
    BIGQUERY,
} = DatabaseType;

/** Imports the script and expects exactly these lines and warnings */
const expectScript = async (
    databaseType: DatabaseType,
    sql: string,
    lines: string[],
    warnings: string[] = []
) => {
    const result = await importScript(sql, databaseType);
    expect(result.lines).toEqual(lines);
    expect(result.warnings).toEqual(warnings);
};

describe('data and programs between the tables', () => {
    it('skips the rows of COPY ... FROM stdin', async () => {
        await expectScript(
            POSTGRESQL,
            `
CREATE TABLE a (id int, name text);
COPY a (id, name) FROM stdin;
1	O'Brien; CREATE TABLE evil (id int);
2	"half open
\\.
CREATE TABLE b (id int);`,
            [
                'TABLE public.a',
                '  id int',
                '  name text',
                'TABLE public.b',
                '  id int',
            ]
        );
    });

    it('skips MySQL programs with a delimiter of their own', async () => {
        await expectScript(
            MYSQL,
            `
CREATE TABLE a (id int);
DELIMITER $$
CREATE PROCEDURE p()
BEGIN
    CREATE TEMPORARY TABLE inside (id int);
    CREATE TABLE inside_too (id int);
END$$
CREATE TRIGGER t BEFORE INSERT ON a FOR EACH ROW BEGIN SET NEW.id = 1; END $$
DELIMITER ;
CREATE TABLE b (id int);`,
            ['TABLE a', '  id int', 'TABLE b', '  id int']
        );
    });

    it('skips T-SQL procedures up to GO', async () => {
        await expectScript(
            SQL_SERVER,
            `
CREATE TABLE dbo.a (id int);
GO
CREATE PROCEDURE dbo.p AS
BEGIN
    CREATE TABLE #rows (id int);
    CREATE TABLE dbo.inside (id int);
    SELECT * FROM #rows;
END
GO
CREATE TABLE dbo.b (id int);
GO`,
            ['TABLE dbo.a', '  id int', 'TABLE dbo.b', '  id int']
        );
    });

    it('skips Oracle programs up to a slash, and the lines of SQL*Plus', async () => {
        await expectScript(
            ORACLE,
            `
REM It's the shop; version 2
PROMPT Creating table A...
CREATE TABLE A (ID NUMBER(10));
CREATE OR REPLACE TRIGGER A_BI BEFORE INSERT ON A FOR EACH ROW
BEGIN
  :NEW.ID := 1;
  EXECUTE IMMEDIATE 'CREATE TABLE INSIDE (ID NUMBER)';
END;
/
CREATE TABLE B (ID NUMBER(10));`,
            ['TABLE A', '  ID NUMBER(10)', 'TABLE B', '  ID NUMBER(10)']
        );
    });

    it('skips PostgreSQL functions with a quoted body', async () => {
        await expectScript(
            POSTGRESQL,
            `
CREATE TABLE a (id int);
CREATE FUNCTION f() RETURNS trigger LANGUAGE plpgsql AS $body$
BEGIN
    CREATE TABLE inside (id int);
    RETURN NEW;
END;
$body$;
CREATE TRIGGER t BEFORE INSERT ON a FOR EACH ROW EXECUTE FUNCTION f();
CREATE TABLE b (id int);`,
            ['TABLE public.a', '  id int', 'TABLE public.b', '  id int']
        );
    });

    it('reads what MySQL hides in versioned comments', async () => {
        await expectScript(
            MYSQL,
            `
/*!40101 SET NAMES utf8 */;
CREATE TABLE a (id int /*!80023 INVISIBLE */, name varchar(20) /*!80016 NOT NULL */) /*!50100 TABLESPACE x */ ENGINE=InnoDB;
/*!50001 CREATE VIEW v AS SELECT 1 AS id */;
/*!50001 DROP VIEW IF EXISTS v */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=root@localhost SQL SECURITY DEFINER */
/*!50001 VIEW v AS select a.name AS name from a */;`,
            [
                'TABLE a',
                '  id int',
                '  name varchar(20) NOT NULL',
                'VIEW v',
                '  name varchar(20) NOT NULL',
                'USES v -> a',
            ]
        );
    });
});

describe('tables that are not ordinary tables', () => {
    it('leaves temporary tables out and says so', async () => {
        await expectScript(
            POSTGRESQL,
            `CREATE TEMP TABLE a (id int); CREATE TEMPORARY TABLE b (id int); CREATE UNLOGGED TABLE c (id int);`,
            ['TABLE public.c', '  id int'],
            [
                'Line 1: "a" is a temporary table and was skipped',
                'Line 1: "b" is a temporary table and was skipped',
            ]
        );
        await expectScript(
            SQL_SERVER,
            `CREATE TABLE #a (id int); CREATE TABLE b (id int);`,
            ['TABLE dbo.b', '  id int'],
            ['Line 1: "#a" is a temporary table and was skipped']
        );
    });

    it('does not show the partitions of a table', async () => {
        await expectScript(
            POSTGRESQL,
            `
CREATE TABLE events (id bigint NOT NULL, day date NOT NULL, PRIMARY KEY (id, day)) PARTITION BY RANGE (day);
CREATE TABLE events_2025 PARTITION OF events FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');
CREATE TABLE events_2026 (id bigint NOT NULL, day date NOT NULL);
ALTER TABLE ONLY events ATTACH PARTITION events_2026 FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');
CREATE INDEX events_day ON ONLY events (day);`,
            [
                'TABLE public.events',
                '  id bigint NOT NULL PK',
                '  day date NOT NULL PK',
                '  primary key (id, day)',
                '  index events_day (day)',
            ],
            [
                'Table "events": its 2 partitions are not shown as separate tables',
                'Table "events": PARTITION BY is not kept in the diagram',
            ]
        );
    });

    it('copies the columns of LIKE, CLONE and INHERITS', async () => {
        await expectScript(
            POSTGRESQL,
            `
CREATE TABLE a (id int PRIMARY KEY, name varchar(20) DEFAULT 'x');
CREATE TABLE b (LIKE a INCLUDING ALL, extra text);
CREATE TABLE c (extra text) INHERITS (a);`,
            [
                'TABLE public.a',
                '  id int NOT NULL PK',
                "  name varchar(20) DEFAULT 'x'",
                'TABLE public.b',
                '  id int NOT NULL',
                "  name varchar(20) DEFAULT 'x'",
                '  extra text',
                'TABLE public.c',
                '  id int NOT NULL',
                "  name varchar(20) DEFAULT 'x'",
                '  extra text',
            ]
        );
        await expectScript(
            MYSQL,
            `CREATE TABLE a (id int PRIMARY KEY, name varchar(20), KEY n (name)); CREATE TABLE b LIKE a;`,
            [
                'TABLE a',
                '  id int NOT NULL PK',
                '  name varchar(20)',
                '  index n (name)',
                'TABLE b',
                '  id int NOT NULL PK',
                '  name varchar(20)',
                '  index n (name)',
            ]
        );
        await expectScript(
            SNOWFLAKE,
            `CREATE TABLE A (ID NUMBER(10,0) PRIMARY KEY); CREATE TABLE B CLONE A;`,
            [
                'TABLE PUBLIC.A',
                '  ID number(10,0) NOT NULL PK',
                'TABLE PUBLIC.B',
                '  ID number(10,0) NOT NULL PK',
            ]
        );
    });

    it('says when a table is made from a query', async () => {
        await expectScript(
            POSTGRESQL,
            `CREATE TABLE a (id int); CREATE TABLE b AS SELECT * FROM a;`,
            ['TABLE public.a', '  id int'],
            [
                'Line 1: table "b" is created from another query or table, so its columns are unknown and it was skipped',
            ]
        );
    });
});

describe('statements that change earlier ones', () => {
    it('keeps the first of two definitions, or the replacing one', async () => {
        await expectScript(
            POSTGRESQL,
            `CREATE TABLE a (id int); CREATE TABLE a (other text); CREATE TABLE s2.a (id text);`,
            ['TABLE public.a', '  id int', 'TABLE s2.a', '  id text'],
            ['Line 1: "a" is defined twice; the first definition was kept']
        );
        await expectScript(
            SNOWFLAKE,
            `CREATE TABLE A (ID INT); CREATE OR REPLACE TABLE A (NAME TEXT);`,
            ['TABLE PUBLIC.A', '  NAME text']
        );
    });

    it('follows DROP and RENAME', async () => {
        await expectScript(
            MYSQL,
            `
CREATE TABLE a (id int, old_name int);
CREATE TABLE b (id int);
CREATE TABLE c (id int);
RENAME TABLE a TO a2, b TO b2;
DROP TABLE IF EXISTS c;
ALTER TABLE a2 RENAME COLUMN old_name TO new_name, ADD COLUMN x int AFTER id, DROP COLUMN id;`,
            ['TABLE a2', '  x int', '  new_name int', 'TABLE b2', '  id int']
        );
    });

    it('drops views, and replaces them', async () => {
        await expectScript(
            POSTGRESQL,
            `
CREATE TABLE a (id int, name text);
CREATE VIEW v AS SELECT id FROM a;
CREATE OR REPLACE VIEW v AS SELECT id, name FROM a;
CREATE VIEW gone AS SELECT id FROM a;
DROP VIEW gone;`,
            [
                'TABLE public.a',
                '  id int',
                '  name text',
                'VIEW public.v',
                '  id int',
                '  name text',
                'USES v -> a',
            ]
        );
    });

    it('puts tables into the schema of SET search_path and USE SCHEMA', async () => {
        await expectScript(
            POSTGRESQL,
            `
SET search_path = billing, pg_catalog;
CREATE TABLE a (id int PRIMARY KEY);
SET search_path = shop;
CREATE TABLE b (id int, a_id int REFERENCES billing.a (id));
ALTER TABLE ONLY b ADD CONSTRAINT b_pkey PRIMARY KEY (id);`,
            [
                'TABLE billing.a',
                '  id int NOT NULL PK',
                'TABLE shop.b',
                '  id int NOT NULL PK',
                '  a_id int',
                '  primary key b_pkey (id)',
                'FK fk_b_a_id_a: b.a_id -> a.id',
            ]
        );
        await expectScript(
            SNOWFLAKE,
            `USE SCHEMA SALES; CREATE TABLE A (ID INT);`,
            ['TABLE SALES.A', '  ID int']
        );
    });

    it('reads defaults, comments and keys that T-SQL adds later', async () => {
        await expectScript(
            SQL_SERVER,
            `
CREATE TABLE [dbo].[a] ([id] [int] IDENTITY(1,1) NOT NULL, [n] [nvarchar](max) NULL, [at] [datetime2](7) NOT NULL,
 CONSTRAINT [PK_a] PRIMARY KEY CLUSTERED ([id] ASC) WITH (PAD_INDEX = OFF) ON [PRIMARY]) ON [PRIMARY]
GO
ALTER TABLE [dbo].[a] ADD CONSTRAINT [DF_a_at] DEFAULT (getdate()) FOR [at]
GO
ALTER TABLE [dbo].[a] ADD DEFAULT ((0)) FOR [n]
GO
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'It''s a table' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'a'
GO
EXEC sys.sp_addextendedproperty N'MS_Description', N'The time', N'SCHEMA', N'dbo', N'TABLE', N'a', N'COLUMN', N'at'
GO`,
            [
                "TABLE dbo.a -- It's a table",
                '  id int NOT NULL PK INCREMENT',
                '  n nvarchar(max) DEFAULT 0',
                '  at datetime2(7) NOT NULL DEFAULT getdate() -- The time',
                '  primary key PK_a (id)',
            ]
        );
    });
});

describe('keys and indexes', () => {
    it('keeps the order of a primary key', async () => {
        await expectScript(
            MARIADB,
            'CREATE TABLE a (x int, y int, z int, PRIMARY KEY (z, x));',
            [
                'TABLE a',
                '  x int NOT NULL PK',
                '  y int',
                '  z int NOT NULL PK',
                '  primary key (z, x)',
            ]
        );
    });

    it('does not repeat a key that the script also writes as an index', async () => {
        await expectScript(
            POSTGRESQL,
            `
CREATE TABLE a (id int NOT NULL, email text);
CREATE UNIQUE INDEX a_pkey ON a USING btree (id);
CREATE UNIQUE INDEX a_email_key ON a USING btree (email);
ALTER TABLE ONLY a ADD CONSTRAINT a_pkey PRIMARY KEY (id);
ALTER TABLE ONLY a ADD CONSTRAINT a_email_key UNIQUE (email);`,
            [
                'TABLE public.a',
                '  id int NOT NULL PK',
                '  email text UNIQUE',
                '  primary key a_pkey (id)',
                '  unique index a_email_key (email)',
            ]
        );
    });

    it('keeps the kind of an index', async () => {
        await expectScript(
            MYSQL,
            `
CREATE TABLE a (id int, body text, place point NOT NULL, FULLTEXT KEY ft (body), SPATIAL KEY sp (place), KEY p (body(20)));
CREATE FULLTEXT INDEX ft2 ON a (body);`,
            [
                'TABLE a',
                '  id int',
                '  body text',
                '  place point NOT NULL',
                '  index ft (body) fulltext',
                '  index sp (place) spatial',
                '  index p (body)',
                '  index ft2 (body) fulltext',
            ]
        );
        await expectScript(
            SQL_SERVER,
            `CREATE TABLE a (id int NOT NULL PRIMARY KEY NONCLUSTERED, day date, INDEX ix UNIQUE (day)); CREATE CLUSTERED INDEX cx ON a (day DESC) INCLUDE (id);`,
            [
                'TABLE dbo.a',
                '  id int NOT NULL PK',
                '  day date UNIQUE',
                '  unique index ix (day)',
                '  index cx (day) clustered',
            ]
        );
    });

    it('explains which indexes a diagram cannot hold', async () => {
        const skipped = (name: string) =>
            `Index "${name}" on table "a" does not name plain columns and was skipped`;
        await expectScript(
            MYSQL,
            'CREATE TABLE a (id int, n varchar(9), KEY e ((lower(n))), KEY mixed (id, (id + 1)), UNIQUE KEY u ((upper(n))));',
            ['TABLE a', '  id int', '  n varchar(9)'],
            [skipped('e'), skipped('mixed'), skipped('u')]
        );
        await expectScript(
            POSTGRESQL,
            `CREATE TABLE a (id int, n text); CREATE INDEX e ON a (lower(n)); CREATE UNIQUE INDEX part ON a (n) WHERE id > 0;`,
            ['TABLE public.a', '  id int', '  n text', '  index part (n)'],
            [
                skipped('e'),
                'Index "part" on table "a" covers only some rows; its WHERE condition is not kept, so the index is not unique in the diagram',
            ]
        );
    });

    it("reads CockroachDB's SHOW CREATE TABLE", async () => {
        await expectScript(
            COCKROACHDB,
            `
CREATE TABLE public.a (
	id UUID NOT NULL DEFAULT gen_random_uuid(),
	n STRING(20) NULL DEFAULT 'a:::b':::STRING,
	meta JSONB NULL,
	at TIMESTAMPTZ NOT NULL DEFAULT now():::TIMESTAMPTZ,
	rowid INT8 NOT VISIBLE NOT NULL DEFAULT unique_rowid(),
	CONSTRAINT "primary" PRIMARY KEY (id ASC),
	UNIQUE INDEX a_n_key (n ASC),
	UNIQUE INDEX a_partial (at ASC) WHERE n = 'x':::STRING,
	INVERTED INDEX a_meta_idx (meta),
	INDEX a_at_idx (at DESC) USING HASH WITH (bucket_count=16),
	INDEX a_store_idx (n ASC, at ASC) STORING (meta),
	FAMILY "primary" (id, n, meta, at),
	CONSTRAINT check_n CHECK (length(n) > 0:::INT8)
) LOCALITY REGIONAL BY TABLE IN PRIMARY REGION;`,
            [
                'TABLE public.a',
                '  id uuid NOT NULL PK DEFAULT gen_random_uuid()',
                "  n varchar(20) UNIQUE DEFAULT 'a:::b'::STRING",
                '  meta jsonb',
                '  at timestamptz NOT NULL DEFAULT now()::TIMESTAMPTZ',
                '  primary key primary (id)',
                '  unique index a_n_key (n)',
                '  index a_partial (at)',
                '  index a_meta_idx (meta) gin',
                '  index a_at_idx (at) hash',
                '  index a_store_idx (n, at)',
                '  check length(n) > 0::INT8',
            ],
            [
                'Index "a_partial" on table "a" covers only some rows; its WHERE condition is not kept, so the index is not unique in the diagram',
                'Table "a": LOCALITY is not kept in the diagram',
            ]
        );
    });
});

describe('types of the script', () => {
    it('keeps enum, composite and domain types with their schema', async () => {
        await expectScript(
            POSTGRESQL,
            `
CREATE TYPE shop."Status" AS ENUM ('new', 'on hold (manual)', 'it''s done');
CREATE TYPE shop.address AS (street text, zip varchar(10));
CREATE DOMAIN shop.email AS varchar(120) NOT NULL CHECK (VALUE ~ '@');
CREATE TABLE shop.a (s shop."Status" DEFAULT 'new'::shop."Status", home shop.address, mail shop.email, many shop."Status"[]);
ALTER TYPE shop."Status" ADD VALUE 'late' BEFORE 'on hold (manual)';`,
            [
                'TABLE shop.a',
                `  s Status DEFAULT 'new'::shop."Status"`,
                '  home address',
                '  mail varchar(120) NOT NULL',
                '  many Status[]',
                "TYPE shop.Status (new | late | on hold (manual) | it's done)",
                'TYPE shop.address (street text | zip varchar(10))',
            ],
            [
                'Type "email" is not kept; its columns use varchar(120), without its CHECK constraint',
            ]
        );
    });

    it('reads SERIAL of MySQL and of PostgreSQL', async () => {
        await expectScript(
            MYSQL,
            'CREATE TABLE a (id SERIAL, PRIMARY KEY (id)); CREATE TABLE b (n SERIAL);',
            [
                'TABLE a',
                '  id bigint unsigned NOT NULL PK INCREMENT',
                'TABLE b',
                '  n bigint unsigned NOT NULL UNIQUE INCREMENT',
            ]
        );
        await expectScript(
            POSTGRESQL,
            'CREATE TABLE a (id bigserial PRIMARY KEY, n smallserial);',
            [
                'TABLE public.a',
                '  id bigserial NOT NULL PK INCREMENT',
                '  n smallserial NOT NULL INCREMENT',
            ]
        );
    });

    it('numbers the rows of an INTEGER PRIMARY KEY in SQLite', async () => {
        await expectScript(
            SQLITE,
            'CREATE TABLE a (id INTEGER PRIMARY KEY, x, n UNSIGNED BIG INT); CREATE TABLE b (id INT PRIMARY KEY) WITHOUT ROWID;',
            [
                'TABLE a',
                '  id integer NOT NULL PK INCREMENT',
                '  x blob',
                '  n unsigned big int',
                'TABLE b',
                '  id int NOT NULL PK',
            ]
        );
    });
});

describe('names that differ only in case', () => {
    it('keeps two such tables apart, also in keys, comments and views', async () => {
        await expectScript(
            POSTGRESQL,
            `
CREATE TABLE "User" (id int PRIMARY KEY, "Name" text);
CREATE TABLE "user" (id int PRIMARY KEY, boss int REFERENCES "User" (id), friend int REFERENCES "user" (id));
CREATE INDEX by_name ON "User" ("Name");
COMMENT ON TABLE "User" IS 'large';
COMMENT ON TABLE "user" IS 'small';
CREATE VIEW both_users AS SELECT "user".id, "User"."Name" FROM "user" JOIN "User" ON "User".id = "user".boss;`,
            [
                'TABLE public.user -- small',
                '  id int NOT NULL PK',
                '  boss int',
                '  friend int',
                'TABLE public.User -- large',
                '  id int NOT NULL PK',
                '  Name text',
                '  index by_name (Name)',
                'VIEW public.both_users',
                '  id int NOT NULL',
                '  Name text',
                'FK fk_user_boss_User: user.boss -> User.id',
                'FK fk_user_friend_user: user.friend -> user.id',
                'USES both_users -> user',
                'USES both_users -> User',
            ]
        );
    });

    it('keeps two such columns apart where the database does', async () => {
        await expectScript(
            POSTGRESQL,
            `
CREATE TABLE a ("Id" int PRIMARY KEY, id text);
CREATE TABLE b (x int REFERENCES a ("Id"), y text REFERENCES a (id));
CREATE UNIQUE INDEX a_id ON a (id);
COMMENT ON COLUMN a.id IS 'small';`,
            [
                'TABLE public.a',
                '  Id int NOT NULL PK',
                '  id text UNIQUE -- small',
                '  unique index a_id (id)',
                'TABLE public.b',
                '  x int',
                '  y text',
                'FK fk_b_x_a: b.x -> a.Id',
                'FK fk_b_y_a: b.y -> a.id',
            ]
        );
        await expectScript(
            MYSQL,
            'CREATE TABLE a (Id int, id text);',
            ['TABLE a', '  Id int'],
            [
                'Line 1: column "id" is defined twice in table "a"; the first definition was kept',
            ]
        );
    });

    it('finds a table and its columns when the case is another one', async () => {
        await expectScript(
            POSTGRESQL,
            `
CREATE TABLE Users (Id int PRIMARY KEY);
CREATE TABLE orders (user_id int REFERENCES USERS (ID));
CREATE VIEW v AS SELECT u.ID FROM public.users u JOIN Users o ON true;`,
            [
                'TABLE public.orders',
                '  user_id int',
                'TABLE public.Users',
                '  Id int NOT NULL PK',
                'VIEW public.v',
                '  ID int NOT NULL',
                'FK fk_orders_user_id_Users: orders.user_id -> Users.Id',
                'USES v -> Users',
            ]
        );
    });
});

describe('views', () => {
    it('finds the tables of a subquery', async () => {
        await expectScript(
            POSTGRESQL,
            `
CREATE TABLE a (id int NOT NULL, name text);
CREATE TABLE b (a_id int, price numeric(8,2));
CREATE VIEW v AS SELECT s.label, t.total
    FROM (SELECT id, name AS label FROM a WHERE name <> 'FROM x') s
    JOIN (SELECT a_id, max(price) AS total FROM b GROUP BY a_id) AS t ON t.a_id = s.id;`,
            [
                'TABLE public.a',
                '  id int NOT NULL',
                '  name text',
                'TABLE public.b',
                '  a_id int',
                '  price numeric(8,2)',
                'VIEW public.v',
                '  label text',
                '  total text',
                'USES v -> a',
                'USES v -> b',
            ]
        );
    });

    it('keeps the indexes and the comment of a materialized view', async () => {
        await expectScript(
            POSTGRESQL,
            `
CREATE TABLE a (id int NOT NULL, kind text);
CREATE MATERIALIZED VIEW mv AS SELECT kind, id FROM a WITH NO DATA;
CREATE UNIQUE INDEX mv_id ON mv USING btree (id);
CREATE INDEX mv_kind ON public.mv (kind, id);
COMMENT ON MATERIALIZED VIEW mv IS 'Kinds';
REFRESH MATERIALIZED VIEW mv;`,
            [
                'TABLE public.a',
                '  id int NOT NULL',
                '  kind text',
                'MATERIALIZED VIEW public.mv -- Kinds',
                '  kind text',
                '  id int NOT NULL UNIQUE',
                '  unique index mv_id (id) btree',
                '  index mv_kind (kind, id)',
                'USES mv -> a',
            ]
        );
    });

    it('reads a ClickHouse view that fills another table', async () => {
        await expectScript(
            CLICKHOUSE,
            `
CREATE TABLE orders (customer UInt64, amount Decimal(18, 4)) ENGINE = MergeTree ORDER BY customer;
CREATE TABLE totals (customer UInt64, total Decimal(38, 4)) ENGINE = MergeTree ORDER BY customer;
CREATE MATERIALIZED VIEW a TO totals AS SELECT customer, sum(amount) AS total FROM orders GROUP BY customer;
CREATE MATERIALIZED VIEW b TO default.totals (customer UInt64, total Decimal(38, 4)) AS SELECT customer, sum(amount) AS total FROM orders GROUP BY customer;`,
            [
                'TABLE default.orders',
                '  customer uint64 NOT NULL PK',
                '  amount decimal(18,4) NOT NULL',
                'TABLE default.totals',
                '  customer uint64 NOT NULL PK',
                '  total decimal(38,4) NOT NULL',
                'MATERIALIZED VIEW default.a',
                '  customer uint64 NOT NULL',
                '  total string NOT NULL',
                'MATERIALIZED VIEW default.b',
                '  customer uint64 NOT NULL',
                '  total decimal(38,4) NOT NULL',
                'USES a -> orders',
                'USES b -> orders',
            ]
        );
    });
});

describe('tables that SQLite makes itself', () => {
    it('leaves out virtual tables with what belongs to them', async () => {
        await expectScript(
            SQLITE,
            `
CREATE TABLE notes (id INTEGER PRIMARY KEY, body TEXT);
CREATE TABLE sqlite_sequence(name,seq);
CREATE TABLE sqlite_stat1(tbl,idx,stat);
CREATE VIRTUAL TABLE docs USING fts5(title, body UNINDEXED, tokenize = 'porter ascii');
CREATE TABLE IF NOT EXISTS 'docs_data'(id INTEGER PRIMARY KEY, block BLOB);
CREATE TABLE IF NOT EXISTS 'docs_idx'(segid, term, pgno, PRIMARY KEY(segid, term)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS 'docs_config'(k PRIMARY KEY, v) WITHOUT ROWID;
CREATE VIRTUAL TABLE boxes USING rtree(id, minx, maxx);
CREATE TABLE IF NOT EXISTS "boxes_node"(nodeno INTEGER PRIMARY KEY,data);
CREATE TABLE docs_mine (id INT);`,
            [
                'TABLE docs_mine',
                '  id int',
                'TABLE notes',
                '  id integer NOT NULL PK INCREMENT',
                '  body text',
            ],
            [
                'Line 5: "docs" is a virtual table and was skipped',
                'Line 9: "boxes" is a virtual table and was skipped',
            ]
        );
    });
});

describe('quotes and backslashes in names and texts', () => {
    // String.raw: the scripts stand here as they are written
    const { raw } = String;

    it.each<[DatabaseType, string, string[]]>([
        [
            POSTGRESQL,
            raw`
CREATE TYPE "it's" AS ENUM ('it''s', '5" pipe', 'a,b', 'back\slash', E'tab\there', '');
CREATE TABLE "a ""b""" ("c.d" int, "e""f" text DEFAULT 'it''s "x" \ y', path text DEFAULT E'C:\\temp', kind "it's" DEFAULT '5" pipe', CHECK ("e""f" <> 'a;b''c'));
COMMENT ON TABLE "a ""b""" IS 'It''s "new"; see C:\docs';
COMMENT ON COLUMN "a ""b"""."c.d" IS E'line 1\nit\'s \\ line 2';`,
            [
                raw`TABLE public.a "b" -- It's "new"; see C:\docs`,
                `  c.d int -- line 1\nit's \\ line 2`,
                raw`  e"f text DEFAULT 'it''s "x" \ y'`,
                raw`  path text DEFAULT E'C:\\temp'`,
                `  kind it's DEFAULT '5" pipe'`,
                `  check "e""f" <> 'a;b''c'`,
                `TYPE public.it's (it's | 5" pipe | a,b | back\\slash | tab\there | )`,
            ],
        ],
        [
            MYSQL,
            raw`
CREATE TABLE ${'`a ``b```'} (
    ${'`c.d`'} int COMMENT 'It''s "new"\nsee C:\\docs',
    path varchar(20) DEFAULT 'C:\\temp',
    label varchar(20) DEFAULT "it's ""x""",
    kind enum('it''s','it\'s too','5" pipe','a,b','back\\slash') DEFAULT 'a,b',
    CHECK (path <> 'a;b\'c')
) COMMENT='100% "real"; it\'s';`,
            [
                'TABLE a `b` -- 100% "real"; it\'s',
                `  c.d int -- It's "new"\nsee C:\\docs`,
                raw`  path varchar(20) DEFAULT 'C:\\temp'`,
                `  label varchar(20) DEFAULT "it's ""x"""`,
                "  kind a `b`_kind DEFAULT 'a,b'",
                raw`  check path <> 'a;b\'c'`,
                raw`TYPE a ${'`b`'}_kind (it's | it's too | 5" pipe | a,b | back\slash)`,
            ],
        ],
        [
            SQL_SERVER,
            raw`
CREATE TABLE [a ]]b]]] ([c.d] int, [e"f] nvarchar(20) DEFAULT N'it''s "x" \ y');
EXEC sp_addextendedproperty N'MS_Description', N'It''s "new"; C:\docs', N'SCHEMA', N'dbo', N'TABLE', N'a ]b]';`,
            [
                raw`TABLE dbo.a ]b] -- It's "new"; C:\docs`,
                '  c.d int',
                raw`  e"f nvarchar(20) DEFAULT N'it''s "x" \ y'`,
            ],
        ],
        [
            ORACLE,
            raw`
CREATE TABLE "a b" ("c.d" NUMBER(10), PATH VARCHAR2(20) DEFAULT 'it''s "x" \ y', Q VARCHAR2(20) DEFAULT q'[it's; new]', N NVARCHAR2(9) DEFAULT nq'!a]'b!');
COMMENT ON COLUMN "a b"."c.d" IS 'It''s "new"; C:\docs';`,
            [
                'TABLE a b',
                raw`  c.d NUMBER(10) -- It's "new"; C:\docs`,
                raw`  PATH VARCHAR2(20) DEFAULT 'it''s "x" \ y'`,
                `  Q VARCHAR2(20) DEFAULT 'it''s; new'`,
                `  N NVARCHAR2(9) DEFAULT n'a]''b'`,
            ],
        ],
        [
            SQLITE,
            raw`CREATE TABLE "a ""b""" ([c.d] INT, ${'`e``f`'} TEXT DEFAULT 'it''s "x" \ y');`,
            [
                'TABLE a "b"',
                '  c.d int',
                raw`  e${'`'}f text DEFAULT 'it''s "x" \ y'`,
            ],
        ],
        [
            SNOWFLAKE,
            raw`
CREATE TABLE "a ""b""" ("c.d" INT COMMENT 'It''s \\ "new"\nx', E VARCHAR DEFAULT 'it\'s', F VARCHAR DEFAULT $$it's \ raw$$) COMMENT = 'It''s';`,
            [
                `TABLE PUBLIC.a "b" -- It's`,
                `  c.d int -- It's \\ "new"\nx`,
                raw`  E varchar DEFAULT 'it\'s'`,
                raw`  F varchar DEFAULT $$it's \ raw$$`,
            ],
        ],
        [
            BIGQUERY,
            raw`
CREATE TABLE shop.a (
    ${'`c-d`'} INT64 OPTIONS(description="It's \"new\"\nC:\\docs"),
    e STRING DEFAULT 'it\'s "x"',
    f STRING DEFAULT r'C:\temp',
    g STRING OPTIONS(description='''three 'quotes' here''')
) OPTIONS(description='It\'s');`,
            [
                `TABLE shop.a -- It's`,
                `  c-d int64 -- It's "new"\nC:\\docs`,
                raw`  e string DEFAULT 'it\'s "x"'`,
                raw`  f string DEFAULT r'C:\temp'`,
                `  g string -- three 'quotes' here`,
            ],
        ],
        [
            CLICKHOUSE,
            raw`
CREATE TABLE ${'`a \\`b`'} (${'`c.d`'} Int32 COMMENT 'It\'s "new"\nC:\\docs', "e""f" String DEFAULT 'it\'s \\ y', kind Enum8('it\'s' = 1, 'a,b' = 2)) ENGINE = MergeTree ORDER BY tuple() COMMENT 'It''s';`,
            [
                "TABLE default.a `b -- It's",
                `  c.d int32 NOT NULL -- It's "new"\nC:\\docs`,
                raw`  e"f string NOT NULL DEFAULT 'it\'s \\ y'`,
                raw`  kind Enum8('it\'s' = 1, 'a,b' = 2) NOT NULL`,
            ],
        ],
    ])('%s', async (databaseType, sql, lines) => {
        await expectScript(databaseType, sql, lines);
    });
});

describe('what a diagram does not keep', () => {
    it('says the same about many tables only once', async () => {
        const tables = [1, 2, 3, 4, 5].map((n) => `t${n}`);
        await expectScript(
            POSTGRESQL,
            tables
                .map(
                    (name) =>
                        `CREATE TABLE ${name} (day date) PARTITION BY RANGE (day);`
                )
                .join('\n'),
            tables.flatMap((name) => [`TABLE public.${name}`, '  day date']),
            [
                'Tables "t1", "t2", "t3" and 2 more: PARTITION BY is not kept in the diagram',
            ]
        );
    });

    it('reads CLUSTER BY of Snowflake before and after the columns', async () => {
        await expectScript(
            SNOWFLAKE,
            `
create or replace TABLE A cluster by (DAY, to_date(AT)) ( DAY DATE, AT TIMESTAMP_NTZ(9) );
create or replace TABLE B ( DAY DATE ) cluster by (DAY);`,
            [
                'TABLE PUBLIC.A',
                '  DAY date',
                '  AT timestamp_ntz(9)',
                'TABLE PUBLIC.B',
                '  DAY date',
            ],
            ['Tables "A", "B": CLUSTER BY is not kept in the diagram']
        );
    });

    it('mentions the SETTINGS of ClickHouse, except the usual one', async () => {
        const table = (name: string, settings: string) =>
            `CREATE TABLE ${name} (id Int32) ENGINE = MergeTree ORDER BY id SETTINGS ${settings};`;
        await expectScript(
            CLICKHOUSE,
            [
                table('a', 'index_granularity = 8192'),
                table('b', 'index_granularity = 1024'),
                table('c', "index_granularity = 8192, storage_policy = 'cold'"),
            ].join('\n'),
            ['a', 'b', 'c'].flatMap((name) => [
                `TABLE default.${name}`,
                '  id int32 NOT NULL PK',
            ]),
            ['Tables "b", "c": SETTINGS is not kept in the diagram']
        );
    });

    it('keeps a collation, but not the default one of PostgreSQL', async () => {
        await expectScript(
            POSTGRESQL,
            `
CREATE TABLE a (
    a text COLLATE pg_catalog."default",
    b text COLLATE "default" NOT NULL,
    c text COLLATE "C" DEFAULT 'x',
    d varchar(5) COLLATE pg_catalog."de-DE-x-icu" NOT NULL
);`,
            [
                'TABLE public.a',
                '  a text',
                '  b text NOT NULL',
                "  c text DEFAULT 'x' COLLATE C",
                '  d varchar(5) NOT NULL COLLATE de-DE-x-icu',
            ]
        );
    });
});

describe('columns that need more than their type', () => {
    it('links the enum of a MySQL table with a space in its name', async () => {
        await expectScript(
            MYSQL,
            "CREATE TABLE items (kind enum('x')); CREATE TABLE `Order Items` (kind enum('a','b') DEFAULT 'a', other enum('x'));",
            [
                'TABLE items',
                '  kind items_kind',
                'TABLE Order Items',
                "  kind Order Items_kind DEFAULT 'a'",
                '  other items_kind',
                'TYPE items_kind (x)',
                'TYPE Order Items_kind (a | b)',
            ]
        );
    });

    it.each([
        [POSTGRESQL, 'GENERATED BY DEFAULT AS IDENTITY', 'id int NOT NULL'],
        [COCKROACHDB, 'GENERATED ALWAYS AS IDENTITY', 'id int NOT NULL'],
        [SQL_SERVER, 'IDENTITY(1,1)', 'id int NOT NULL'],
        [ORACLE, 'GENERATED ALWAYS AS IDENTITY', 'id INT NOT NULL'],
        [MYSQL, 'AUTO_INCREMENT', 'id int NOT NULL'],
        [MARIADB, 'AUTO_INCREMENT', 'id int NOT NULL'],
        // Only here a column that is numbered can be empty
        [SNOWFLAKE, 'AUTOINCREMENT', 'id int'],
    ])('%s: a column with %s is %s', async (databaseType, clause, column) => {
        const { lines } = await importScript(
            `CREATE TABLE a (id int ${clause}, n int);`,
            databaseType
        );
        expect(lines[1]).toBe(`  ${column} INCREMENT`);
    });
});
