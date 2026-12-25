// @vitest-environment node
/**
 * The result of a metadata query must become the same diagram as the script
 * that made the schema. Where the two differ, the lines are listed here with
 * the reason: `- ` stands before what only the script gives, `+ ` before what
 * only the query gives.
 *
 * The results for `awkward` were recorded on MySQL 9.7, ClickHouse 27.1 and
 * CockroachDB 25.2. The others are written by hand, in the form in which those
 * databases print them. See query-on-engines.test.ts for PostgreSQL and SQLite.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DatabaseType } from '@/lib/domain/database-type';
import {
    compareImports,
    importQueryResult,
    importScript,
} from '@/lib/data/sql-import/__tests__/describe-diagram';

const pathOf = (file: string) => fileURLToPath(new URL(file, import.meta.url));
const read = (name: string) => {
    const own = pathOf(`./fixtures/${name}`);
    const shared = pathOf(`../../sql-import/__tests__/fixtures/${name}`);
    return readFileSync(existsSync(own) ? own : shared, 'utf8');
};

type Differences = Record<string, string[]>;
const linesOf = (differences: Differences) =>
    Object.values(differences).flat().sort();

const CASES: [name: string, databaseType: DatabaseType, Differences][] = [
    ['phpmyadmin', DatabaseType.MARIADB, {}],
    [
        'ddl',
        DatabaseType.BIGQUERY,
        {
            'columns of a view can be null and have no size or comment': [
                '- shop.open_orders: email string(256) NOT NULL -- Login "name"; unique',
                '+ shop.open_orders: email string',
                '- shop.open_orders: order_no int64 NOT NULL',
                '+ shop.open_orders: order_no int64',
            ],
        },
    ],
    [
        'ssms',
        DatabaseType.SQL_SERVER,
        {
            'only the server knows the type of a computed column': [
                '- dbo.Customers: Total nvarchar(max)',
                '+ dbo.Customers: Total numeric(20,2)',
                '- Warning: Table "Customers": the expression of computed column "Total" is not kept, and its type is unknown',
                '+ Warning: Table "Customers": the expression of computed column "Total" is not kept',
            ],
            'the query already gives the columns the type behind an alias': [
                '- Warning: Type "Flag" is not kept; its columns use [bit]',
            ],
        },
    ],
    [
        'dbms-metadata',
        DatabaseType.ORACLE,
        {
            'the query leaves out BYTE, which is the default': [
                `- SHOP.CUSTOMERS: NAME VARCHAR2(80 BYTE) DEFAULT 'O''Brien'`,
                `+ SHOP.CUSTOMERS: NAME VARCHAR2(80) DEFAULT 'O''Brien'`,
                '- SHOP.ORDERS: TENANT CHAR(4 BYTE) NOT NULL PK',
                '+ SHOP.ORDERS: TENANT CHAR(4) NOT NULL PK',
            ],
        },
    ],
    [
        'get-ddl',
        DatabaseType.SNOWFLAKE,
        {
            'the query gives no size where it is the default': [
                '- PUBLIC.CUSTOMERS: CREATED timestamp_ntz(9) DEFAULT CURRENT_TIMESTAMP()',
                '+ PUBLIC.CUSTOMERS: CREATED timestamp_ntz DEFAULT CURRENT_TIMESTAMP()',
                '- PUBLIC.CUSTOMERS: PHOTO binary(8388608)',
                '+ PUBLIC.CUSTOMERS: PHOTO binary',
                '- PUBLIC.CUSTOMERS: SEEN timestamp_tz(9)',
                '+ PUBLIC.CUSTOMERS: SEEN timestamp_tz',
            ],
            'columns of a view can be null and have comments of their own': [
                '- SALES.OPEN_ORDERS: EMAIL varchar(256) NOT NULL -- Login name',
                '+ SALES.OPEN_ORDERS: EMAIL varchar(256)',
                '- SALES.OPEN_ORDERS: OrderNo number(38,0) NOT NULL',
                '+ SALES.OPEN_ORDERS: OrderNo number(38,0)',
            ],
            'the query does not read clustering keys': [
                '- Warning: Table "ORDERS": CLUSTER BY is not kept in the diagram',
            ],
        },
    ],
    [
        'awkward',
        DatabaseType.MYSQL,
        {
            'the server gives a name to keys without one': [
                '- FK fk_Order Items_person Id_people: Order Items.person Id -> people.id on delete set null on update cascade',
                '+ FK order items_ibfk_1: Order Items.person Id -> people.id on delete set null on update cascade',
            ],
            'NO ACTION is what happens anyway': [
                '- FK note parent: item notes.parent -> item notes.id on delete no action',
                '+ FK note parent: item notes.parent -> item notes.id',
            ],
            'the server makes an index for UNIQUE and for each foreign key': [
                '+ people: unique index userId (userId)',
                '+ Order Items: index person Id (person Id)',
                '+ item notes: index note parent (parent)',
                '+ item notes: index same rows (z, x, y)',
            ],
            'a type is named after the first table that has its values': [
                '- TYPE people_kind (it\'s | 5" pipe | a,b | back\\slash)',
                '+ TYPE Order Items_kind (it\'s | 5" pipe | a,b | back\\slash)',
                '- Order Items: kind people_kind',
                '+ Order Items: kind Order Items_kind',
                `- people: kind people_kind DEFAULT '5" pipe'`,
                `+ people: kind Order Items_kind DEFAULT '5" pipe'`,
            ],
            'the server writes expressions and values in its own way': [
                `- people: check email LIKE '%@%' AND phone <> 'a\\\\b'`,
                `+ people: check ((\`email\` like _utf8mb4'%@%') and (\`phone\` <> _utf8mb4'a\\\\b'))`,
                `- people: meta json DEFAULT (json_object('a', 'it''s'))`,
                `+ people: meta json DEFAULT (json_object(_utf8mb4'a',_utf8mb4'it\\'s'))`,
                '- people: n tinyint(1) NOT NULL DEFAULT 1',
                `+ people: n tinyint(1) NOT NULL DEFAULT '1'`,
                `- people: raw binary(4) DEFAULT 'ab'`,
                '+ people: raw binary(4) DEFAULT 0x6162',
                '- people: y year DEFAULT 2024',
                `+ people: y year DEFAULT '2024'`,
            ],
            'CHARACTER SET ascii comes with a collation': [
                '- people: uid char(36) DEFAULT (uuid())',
                '+ people: uid char(36) DEFAULT (uuid()) COLLATE ascii_general_ci',
            ],
            'information_schema cannot hold an emoji': [
                '- TABLE people -- The "main" table.\nSee C:\\docs\t(tab) – ümlaut 🎉',
                '+ TABLE people -- The "main" table.\nSee C:\\docs\t(tab) – ümlaut ?',
            ],
            'only the server knows the types of a view': [
                '- v: n text',
                '+ v: n bigint',
                '- v2: n text',
                '+ v2: n bigint',
                '- v2: email varchar(80) COLLATE utf8mb4_bin -- plain',
                '+ v2: email varchar(80) -- plain',
            ],
        },
    ],
    [
        'awkward',
        DatabaseType.CLICKHOUSE,
        {
            'the server writes values in its own way': [
                `- shop.customers: name string NOT NULL PK DEFAULT 'it''s "x" \\\\ y'`,
                `+ shop.customers: name string NOT NULL PK DEFAULT 'it\\'s "x" \\\\ y'`,
            ],
            'the server keeps a Nested column as one array for each part': [
                '- shop.orders: n Nested(a UInt8, b String) NOT NULL',
                '+ shop.orders: n.a uint8[] NOT NULL',
                '+ shop.orders: n.b string[] NOT NULL',
            ],
            'only the server knows the types of a view': [
                '- shop.mv: n string NOT NULL',
                '+ shop.mv: n uint64 NOT NULL',
                '- shop.mv: total string NOT NULL',
                '+ shop.mv: total AggregateFunction(sum, Decimal(18, 4)) NOT NULL',
                '- shop.names: cnt string NOT NULL',
                '+ shop.names: cnt uint64 NOT NULL',
                '- shop.own: n string NOT NULL',
                '+ shop.own: n uint64 NOT NULL',
            ],
            'the query does not list temporary tables': [
                '- Warning: "tmp" is a temporary table and was skipped',
            ],
            'the tables come in another order': [
                '- Warning: Tables "orders", "logs", "totals", "plain": ENGINE is not kept in the diagram',
                '+ Warning: Tables "logs", "orders", "plain", "totals": ENGINE is not kept in the diagram',
            ],
        },
    ],
    [
        'awkward',
        DatabaseType.COCKROACHDB,
        {
            'INT has 64 bits, and SERIAL is a default': [
                ...['a', 'b', 'c'].flatMap((name) => [
                    `- sales.Order Items: ${name} int NOT NULL PK`,
                    `+ sales.Order Items: ${name} bigint NOT NULL PK`,
                ]),
                '- sales.Order Items: person int',
                '+ sales.Order Items: person bigint',
                ...['x', 'y', 'z', 'parent'].flatMap((name) => [
                    `- public.notes: ${name} int`,
                    `+ public.notes: ${name} bigint`,
                ]),
                '- public.no_pk: n int',
                '+ public.no_pk: n bigint',
                '- public.notes: sr serial NOT NULL INCREMENT',
                '+ public.notes: sr bigint NOT NULL DEFAULT unique_rowid()',
            ],
            'the server gives a name to keys without one': [
                '- FK fk_Order Items_person_people: Order Items.person -> people.id on delete cascade on update set null',
                '+ FK Order Items_person_fkey: Order Items.person -> people.id on delete cascade on update set null',
                '- sales.Order Items: primary key (c, a, b)',
                '+ sales.Order Items: primary key Order Items_pkey (c, a, b)',
                '+ public.people: primary key people_pkey (id)',
                '+ public.people: unique index people_user Id_key (user Id)',
            ],
            'the server writes expressions and values in its own way': [
                `- public.people: check price > 0 AND name <> 'a;b'`,
                `+ public.people: check ((price > 0) AND (name != 'a;b'::STRING))`,
                `- public.people: data bytea DEFAULT b'\\x00\\xff'`,
                `+ public.people: data bytea DEFAULT '\\x00ff'::BYTES`,
                '- public.people: geo geography(POINT, 4326)',
                '+ public.people: geo geography(POINT,4326)',
                `- public.people: meta jsonb DEFAULT '{"a": 1}'`,
                `+ public.people: meta jsonb DEFAULT '{"a": 1}'::JSONB`,
                `- public.people: name varchar(80) NOT NULL DEFAULT 'it''s "x" \\ y' -- It's "name"`,
                `+ public.people: name varchar(80) NOT NULL DEFAULT e'it\\'s "x" \\\\ y'::STRING -- It's "name"`,
                `- public.people: state status DEFAULT 'new'`,
                `+ public.people: state status DEFAULT 'new'::public.status`,
                `- public.people: tags text[] DEFAULT ARRAY['a', 'b']`,
                `+ public.people: tags text[] DEFAULT '{a,b}'::STRING[]`,
            ],
            'columns of a view can be null, and only the server knows their types':
                [
                    '- public.cheap: id bigint NOT NULL',
                    '+ public.cheap: id bigint',
                    '- public.cheap: n text',
                    '+ public.cheap: n bigint',
                    '- sales.mat: id bigint NOT NULL',
                    '+ sales.mat: id bigint',
                ],
        },
    ],
];

describe('the result of a metadata query', () => {
    it.each(CASES)(
        'equals the script: %s (%s)',
        async (name, databaseType, differences) => {
            const file = `${name}.${databaseType}`;
            const script = await importScript(
                read(`${file}.sql`),
                databaseType
            );
            const query = await importQueryResult(
                read(`${file}.json`),
                databaseType
            );
            expect(compareImports(script, query)).toEqual(linesOf(differences));
        }
    );

    it('knows the types of a BigQuery view also without its tables', async () => {
        const result = JSON.parse(read('ddl.bigquery.json'));
        const { lines, warnings } = await importQueryResult(
            JSON.stringify({
                ...result,
                tables: result.tables.filter(
                    ({ type }: { type: string }) => type === 'VIEW'
                ),
                pk_info: [],
                fk_info: [],
            }),
            DatabaseType.BIGQUERY
        );
        expect(lines).toEqual([
            'VIEW shop.open_orders',
            '  order_no int64',
            '  email string',
        ]);
        expect(warnings).toEqual([]);
    });

    // MySQL 5.7 and MariaDB print RESTRICT also when nothing was specified
    const RESTRICT = ['x -> Order Items.a', 'y -> Order Items.b']
        .concat('z -> Order Items.c')
        .flatMap((columns) => [
            `- FK same rows: item notes.${columns} on delete restrict`,
            `+ FK same rows: item notes.${columns}`,
        ]);

    // Both ran on MySQL 9.7 as well, so the values are in the form of MySQL
    it.each<[string, Differences]>([
        [
            'mysql57',
            {
                'RESTRICT says nothing here': RESTRICT,
                'there were no checks yet': [
                    `- people: check ((\`email\` like _utf8mb4'%@%') and (\`phone\` <> _utf8mb4'a\\\\b'))`,
                ],
            },
        ],
        ['mariadb', { 'RESTRICT says nothing here': RESTRICT }],
    ])(
        'is the same from the %s query on the same server',
        async (name, differences) => {
            const mysql = await importQueryResult(
                read('awkward.mysql.json'),
                DatabaseType.MYSQL
            );
            const other = await importQueryResult(
                read(`awkward.${name}-query-on-mysql.json`),
                DatabaseType.MYSQL
            );
            expect(compareImports(mysql, other)).toEqual(linesOf(differences));
        }
    );
});
