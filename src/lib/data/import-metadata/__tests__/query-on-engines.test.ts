// @vitest-environment node
/**
 * Creates schemas in real engines, runs our own metadata query there and
 * compares the import of its result with the import of the script. The lines
 * that differ are listed with the reason: `- ` stands before what only the
 * script gives, `+ ` before what only the query gives.
 */
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { citext } from '@electric-sql/pglite/contrib/citext';
import { describe, expect, it } from 'vitest';
import { DatabaseType } from '@/lib/domain/database-type';
import {
    compareImports,
    importQueryResult,
    importScript,
} from '@/lib/data/sql-import/__tests__/describe-diagram';
import { importMetadataScripts } from '../scripts/scripts';
import { minimizeQuery } from '../utils';

const read = (file: string) =>
    readFileSync(fileURLToPath(new URL(file, import.meta.url)), 'utf8');

type Differences = Record<string, string[]>;
const linesOf = (differences: Differences) =>
    Object.values(differences).flat().sort();

interface Row {
    metadata_json_to_import: string;
}

const queryPostgreSQL = async (script: string): Promise<string> => {
    const db = await PGlite.create({ extensions: { citext } });
    try {
        await db.exec(script);
        const query = importMetadataScripts[DatabaseType.POSTGRESQL]();
        const { rows } = await db.query<Row>(minimizeQuery(query));
        return rows[0].metadata_json_to_import;
    } finally {
        await db.close();
    }
};

const querySQLite = (script: string): string => {
    const db = new DatabaseSync(':memory:');
    try {
        db.exec(script);
        const query = importMetadataScripts[DatabaseType.SQLITE]();
        const row = db.prepare(minimizeQuery(query)).get();
        return (row as unknown as Row).metadata_json_to_import;
    } finally {
        db.close();
    }
};

const compare = async (
    script: string,
    result: string,
    databaseType: DatabaseType
) =>
    compareImports(
        await importScript(script, databaseType),
        await importQueryResult(result, databaseType)
    );

describe('PostgreSQL', () => {
    it.each<[string, string, Differences]>([
        [
            'a dump of pg_dump',
            '../../sql-import/__tests__/fixtures/pg-dump.postgresql.sql',
            {
                'columns of a view can be null, and only the server knows their types':
                    [
                        '- public.big_spenders: email varchar(120) NOT NULL',
                        '+ public.big_spenders: email varchar(120)',
                        '- public.big_spenders: id int NOT NULL',
                        '+ public.big_spenders: id int',
                        '- public.big_spenders: orders text',
                        '+ public.big_spenders: orders bigint',
                    ],
            },
        ],
        [
            'awkward names, types and values',
            './fixtures/awkward.postgresql.sql',
            {
                'the server gives a name to keys without one': [
                    '- FK fk_Order Items_person Id_people: Order Items.person Id -> people.id',
                    '+ FK Order Items_person Id_fkey: Order Items.person Id -> people.id',
                    '- FK fk_parts_person_people: parts.person -> people.id on delete cascade',
                    '+ FK parts_person_fkey: parts.person -> people.id on delete cascade',
                    '- FK fk_user_boss_User: user.boss -> User.id on delete set null',
                    '+ FK user_boss_fkey: user.boss -> User.id on delete set null',
                    '- audit.people: primary key (when, id)',
                    '+ audit.people: primary key people_pkey (when, id)',
                    '- public.parts: primary key (id, at)',
                    '+ public.parts: primary key parts_pkey (id, at)',
                    '+ public.people: primary key people_pkey (id)',
                    '+ public.User: primary key User_pkey (id)',
                    '+ public.user: primary key user_pkey (id)',
                    '+ public.people: unique index people_userId_key (userId)',
                    '- My Schema.Order Items: unique index uq_Order Items_a_person Id (a, person Id)',
                    '+ My Schema.Order Items: unique index Order Items_a_person Id_key (a, person Id)',
                    '+ My Schema.Order Items: unique index Order Items_person Id_key (person Id)',
                ],
                'the kind of an index is known even when it was not given': [
                    '- public.mv: unique index mv_kind (kind)',
                    '+ public.mv: unique index mv_kind (kind) btree',
                    '- public.parts: index parts_person (person)',
                    '+ public.parts: index parts_person (person) btree',
                    '- public.people: index people_active (email)',
                    '+ public.people: index people_active (email) btree',
                    '- public.people: unique index people_cover (phone, nick)',
                    '+ public.people: unique index people_cover (phone, nick) btree',
                ],
                'SERIAL is an integer that counts': [
                    '- My Schema.Order Items: id bigserial NOT NULL INCREMENT',
                    '+ My Schema.Order Items: id bigint NOT NULL INCREMENT',
                    '- public.User: id serial NOT NULL PK INCREMENT',
                    '+ public.User: id int NOT NULL PK INCREMENT',
                    '- public.user: id bigserial NOT NULL PK INCREMENT',
                    '+ public.user: id bigint NOT NULL PK INCREMENT',
                ],
                'the server writes expressions and values in its own way': [
                    `- public.child: note text DEFAULT 'x'`,
                    `+ public.child: note text DEFAULT 'x'::text`,
                    `- public.parent: note text DEFAULT 'x'`,
                    `+ public.parent: note text DEFAULT 'x'::text`,
                    '- public.late: check id > 0',
                    '+ public.late: check (id > 0)',
                    `- public.late: filled text NOT NULL DEFAULT 'a''b "c"'`,
                    `+ public.late: filled text NOT NULL DEFAULT 'a''b "c"'::text`,
                    `- public.people: check email ~ '^[^@\\s]+@[^@\\s]+$' AND "userId" > 0`,
                    `+ public.people: check ((email ~ '^[^@\\s]+@[^@\\s]+$'::text) AND ("userId" > 0))`,
                    `- public.people: check phone ~ '^\\d+$'`,
                    `+ public.people: check (phone ~ '^\\d+$'::text)`,
                    `- public.people: kind pipe DEFAULT '5" pipe'`,
                    `+ public.people: kind pipe DEFAULT '5" pipe'::pipe`,
                    `- public.people: multi text DEFAULT E'line 1\\nline 2'`,
                    `+ public.people: multi text DEFAULT 'line 1\nline 2'::text`,
                    `- public.people: nick text DEFAULT 'say "hi"' -- Shown as "nick"; it's \\ optional\nsecond line`,
                    `+ public.people: nick text DEFAULT 'say "hi"'::text -- Shown as "nick"; it's \\ optional\nsecond line`,
                    `- public.people: phone text DEFAULT 'C:\\temp'`,
                    `+ public.people: phone text DEFAULT 'C:\\temp'::text`,
                    `- public.people: raw bytea DEFAULT '\\x00ff'`,
                    `+ public.people: raw bytea DEFAULT '\\x00ff'::bytea`,
                    `- public.people: score double precision DEFAULT 'NaN'`,
                    `+ public.people: score double precision DEFAULT 'NaN'::double precision`,
                    `- public.people: tags text[] DEFAULT '{}'`,
                    `+ public.people: tags text[] DEFAULT '{}'::text[]`,
                    `- public.people: UPPER varchar DEFAULT upper('x') COLLATE C`,
                    `+ public.people: UPPER varchar DEFAULT upper('x'::text) COLLATE C`,
                    '- TYPE My Schema.Money Amount (amount numeric(12,2) | Currency Code char(3) | tags text[])',
                    '+ TYPE My Schema.Money Amount (amount numeric(12,2) | Currency Code character(3) | tags text[])',
                    '- Warning: Type "labels" is not kept; its columns use varchar(20)[]',
                    '+ Warning: Type "labels" is not kept; its columns use character varying(20)[]',
                ],
                'columns of a view can be null, and only the server knows their types':
                    [
                        '- public.v: id int NOT NULL',
                        '+ public.v: id int',
                        '- public.v: n text',
                        '+ public.v: n bigint',
                        '- audit.v2: id int NOT NULL',
                        '+ audit.v2: id int',
                        '- audit.v2: n text',
                        '+ audit.v2: n bigint',
                        '- public.mv: total text',
                        '+ public.mv: total bigint',
                    ],
                'the query does not list partitions': [
                    '- Warning: Table "parts": its 2 partitions are not shown as separate tables',
                ],
            },
        ],
    ])('gives the same as the script: %s', async (_, file, differences) => {
        const script = read(file);
        // PGlite has no input to copy rows from
        const schema = script.replace(/^COPY [^]*?^\\\.$/gm, '');
        const result = await queryPostgreSQL(schema);
        expect(await compare(script, result, DatabaseType.POSTGRESQL)).toEqual(
            linesOf(differences)
        );
    });
});

describe('SQLite', () => {
    it.each<[string, string, Differences]>([
        [
            'a migration of Prisma',
            '../../sql-import/__tests__/fixtures/prisma.sqlite.sql',
            {},
        ],
        [
            'awkward names, types and values',
            './fixtures/awkward.sqlite.sql',
            {
                'SQLite writes a normal statement for CREATE TABLE ... AS SELECT':
                    [
                        '- Warning: Table "copied" is created from another query or table, so its columns are unknown and it was skipped',
                        '+ TABLE copied',
                        '+ copied: id int',
                        '+ copied: cost num',
                        '+ copied: notype blob',
                    ],
            },
        ],
    ])('gives the same as the script: %s', async (_, file, differences) => {
        const script = read(file);
        const result = querySQLite(script);
        expect(await compare(script, result, DatabaseType.SQLITE)).toEqual(
            linesOf(differences)
        );
    });
});
