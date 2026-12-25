// @vitest-environment node
/** Indexes of an imported script, exported again for the same database */
import { PGlite } from '@electric-sql/pglite';
import { citext } from '@electric-sql/pglite/contrib/citext';
import { hstore } from '@electric-sql/pglite/contrib/hstore';
import { ltree } from '@electric-sql/pglite/contrib/ltree';
import { describe, expect, it } from 'vitest';
import { dataTypeMap } from '@/lib/data/data-types/data-types';
import { sqlImportToDiagram } from '@/lib/data/sql-import';
import { DatabaseType } from '@/lib/domain/database-type';
import { databaseIndexTypes, type IndexType } from '@/lib/domain/db-index';
import { exportSQL } from '../export-sql-script';

const roundTrip = async (sqlContent: string, databaseType: DatabaseType) => {
    const diagram = await sqlImportToDiagram({
        sqlContent,
        sourceDatabaseType: databaseType,
        targetDatabaseType: databaseType,
    });
    const { sql, warnings } = exportSQL(diagram, databaseType);
    const lines = sql.split('\n').map((line) => line.trim());
    return {
        sql,
        warnings,
        columns: lines.filter((line) => /^[`["]\w+[`\]"] /.test(line)),
        indexes: lines.filter((line) => /^CREATE.* INDEX /.test(line)),
    };
};

describe('MySQL', () => {
    const { MYSQL } = DatabaseType;

    it('indexes the beginning of a long text and leaves its type alone', async () => {
        const { columns, indexes, warnings } = await roundTrip(
            `CREATE TABLE t (
                note text, tiny tinytext, data blob, url varchar(2048), kind enum('TEXT', 'BLOB'),
                KEY n (note(50)), UNIQUE KEY un (note(20)), KEY tn (tiny(9)), KEY d (data(9)), KEY u (url(191)), KEY k (kind)
            );`,
            MYSQL
        );
        expect(columns).toEqual([
            '`note` TEXT,',
            '`tiny` TINYTEXT,',
            '`data` BLOB,',
            '`url` VARCHAR(2048),',
            "`kind` ENUM('TEXT', 'BLOB')",
        ]);
        expect(indexes).toEqual([
            'CREATE UNIQUE INDEX `un` ON `t` (`note`(255));',
            'CREATE INDEX `tn` ON `t` (`tiny`(63));',
            'CREATE INDEX `d` ON `t` (`data`(255));',
            'CREATE INDEX `u` ON `t` (`url`(255));',
            'CREATE INDEX `k` ON `t` (`kind`);',
        ]);
        expect(warnings).toContain(
            'Index left out because un has the same columns: t index n.'
        );
    });

    it('shortens the columns of a key that would be too long', async () => {
        const { indexes } = await roundTrip(
            `CREATE TABLE t (a varchar(255), b varchar(255), c varchar(255), d varchar(255), n int,
                KEY three (a, b, c), KEY four (a(9), b(9), c(9), d(9)), KEY five (a(9), b(9), c(9), d(9), n));`,
            MYSQL
        );
        expect(indexes).toEqual([
            'CREATE INDEX `three` ON `t` (`a`, `b`, `c`);',
            'CREATE INDEX `four` ON `t` (`a`(190), `b`(190), `c`(190), `d`(190));',
            'CREATE INDEX `five` ON `t` (`a`(151), `b`(151), `c`(151), `d`(151), `n`);',
        ]);
    });

    it('keeps full-text and spatial indexes next to plain ones', async () => {
        const { indexes, warnings } = await roundTrip(
            `CREATE TABLE t (name varchar(9), place point NOT NULL, UNIQUE KEY u (name), FULLTEXT KEY ft (name), SPATIAL KEY sp (place));`,
            MYSQL
        );
        expect(indexes).toEqual([
            'CREATE UNIQUE INDEX `u` ON `t` (`name`);',
            'CREATE FULLTEXT INDEX `ft` ON `t` (`name`);',
            'CREATE SPATIAL INDEX `sp` ON `t` (`place`);',
        ]);
        expect(warnings).toEqual([]);
    });

    it('still needs a whole value where a key refers to it', async () => {
        const { columns } = await roundTrip(
            `CREATE TABLE t (code text, PRIMARY KEY (code(100)));`,
            MYSQL
        );
        expect(columns).toEqual(['`code` VARCHAR(255) NOT NULL,']);
    });
});

describe('SQL Server', () => {
    it('keeps the clustered index, which then is not the primary key', async () => {
        const { sql, indexes } = await roundTrip(
            `CREATE TABLE t (id int NOT NULL CONSTRAINT pk PRIMARY KEY NONCLUSTERED, day date); CREATE CLUSTERED INDEX cx ON t (day);`,
            DatabaseType.SQL_SERVER
        );
        expect(sql).toContain(
            'CONSTRAINT [pk] PRIMARY KEY NONCLUSTERED ([id])'
        );
        expect(indexes).toEqual([
            'CREATE CLUSTERED INDEX [cx] ON [dbo].[t] ([day]);',
        ]);
    });
});

describe('names of keys', () => {
    it('writes a name the database would not choose by itself', async () => {
        const script = `CREATE TABLE t (id int CONSTRAINT my_key PRIMARY KEY, a int, b int, UNIQUE (a)); CREATE UNIQUE INDEX my_b ON t (b);`;
        const { sql, columns, indexes } = await roundTrip(
            script,
            DatabaseType.POSTGRESQL
        );
        expect(sql).toContain('CONSTRAINT "my_key" PRIMARY KEY ("id")');
        expect(columns).toContain('"a" int UNIQUE,');
        expect(indexes).toEqual([
            'CREATE UNIQUE INDEX "my_b" ON "public"."t" ("b");',
        ]);
    });

    it('leaves out the names a database chooses', async () => {
        const pg = await roundTrip(
            `CREATE TABLE t (id int, a int, CONSTRAINT t_pkey PRIMARY KEY (id), CONSTRAINT t_a_key UNIQUE (a));`,
            DatabaseType.POSTGRESQL
        );
        expect(pg.sql).not.toMatch(/CONSTRAINT|INDEX/);
        const mysql = await roundTrip(
            'CREATE TABLE t (id int PRIMARY KEY, a int, UNIQUE KEY a (a));',
            DatabaseType.MYSQL
        );
        expect(mysql.sql).not.toMatch(/CONSTRAINT|INDEX/);
        // PostgreSQL's pattern is an ordinary name everywhere else
        const sqlite = await roundTrip(
            'CREATE TABLE t (id integer PRIMARY KEY, a int); CREATE UNIQUE INDEX t_a_key ON t (a);',
            DatabaseType.SQLITE
        );
        expect(sqlite.indexes).toEqual([
            'CREATE UNIQUE INDEX "t_a_key" ON "t" ("a");',
        ]);
    });
});

describe('PostgreSQL', () => {
    const { POSTGRESQL } = DatabaseType;

    it('keeps an index method that suits the column', async () => {
        const { indexes, warnings } = await roundTrip(
            `CREATE TABLE t (doc tsvector, tags text[], meta jsonb, raw json, place point, span int4range, ip inet, day date, name text);
             CREATE INDEX i1 ON t USING gin (doc);
             CREATE INDEX i2 ON t USING gin (tags, meta);
             CREATE INDEX i3 ON t USING gin (raw);
             CREATE INDEX i4 ON t USING gist (place);
             CREATE INDEX i5 ON t USING gist (span);
             CREATE INDEX i6 ON t USING gist (ip inet_ops);
             CREATE INDEX i7 ON t USING spgist (place);
             CREATE INDEX i8 ON t USING brin (day);
             CREATE INDEX i9 ON t USING hash (name);
             CREATE INDEX i10 ON t USING gin (name gin_trgm_ops);`,
            POSTGRESQL
        );
        expect(indexes.map((line) => line.split(' "public"."t" ')[1])).toEqual([
            'USING GIN ("doc");',
            'USING GIN ("tags", "meta");',
            'USING GIN (("raw"::jsonb));',
            'USING GIST ("place");',
            'USING GIST ("span");',
            'USING GIST ("ip" inet_ops);',
            'USING SPGIST ("place");',
            'USING BRIN ("day");',
            'USING HASH ("name");',
            '("name"); -- GIN needs array, jsonb, tsvector or hstore columns; created as B-tree',
        ]);
        expect(warnings).toEqual([
            'GIN needs array, jsonb, tsvector or hstore columns; created as B-tree: public.t index i10.',
        ]);
    });

    it('never writes an index PostgreSQL refuses, for any type', async () => {
        const notHere = /^(enum|user-defined|vector|geometry|geography)$/;
        const names = dataTypeMap[POSTGRESQL].map(({ name }) => name)
            .filter((name) => !notHere.test(name))
            .flatMap((name) =>
                /serial/.test(name) ? [name] : [name, `${name}[]`]
            );
        const methods: (IndexType | undefined)[] = [
            undefined,
            'spgist',
            ...databaseIndexTypes[POSTGRESQL]!,
        ];
        const script = names
            .map((type, t) =>
                [
                    `CREATE TABLE t${t} (c ${type});`,
                    ...methods.map(
                        (method, i) =>
                            `CREATE INDEX t${t}_${i} ON t${t} ${method ? `USING ${method} ` : ''}(c);`
                    ),
                ].join('\n')
            )
            .join('\n');
        const { sql, indexes } = await roundTrip(script, POSTGRESQL);
        const db = await PGlite.create({
            extensions: { citext, hstore, ltree },
        });
        try {
            await db.exec(sql);
        } finally {
            await db.close();
        }
        for (const method of ['GIN', 'GIST', 'SPGIST', 'BRIN', 'HASH']) {
            expect(
                indexes.filter((line) => line.includes(`USING ${method} `))
                    .length,
                method
            ).toBeGreaterThan(3);
        }
    });
});
