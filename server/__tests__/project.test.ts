// @vitest-environment node
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DatabaseType } from '../../src/lib/domain/database-type';
import { listSources, readSource } from '../project';
import { parseAddress, parseDatabaseUrl } from '../project/connections';

let project: string;

const write = async (files: Record<string, string | Buffer>) => {
    for (const [name, content] of Object.entries(files)) {
        const file = path.join(project, name);
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(file, content);
    }
};

const idsOf = async (root = project) =>
    (await listSources(root)).files.map(({ id }) => id);

beforeEach(async () => {
    project = await mkdtemp(path.join(tmpdir(), 'schemacanvas-project-'));
    // Those of the computer that runs the tests
    for (const name of Object.keys(process.env)) {
        if (/DATABASE|^PG|MYSQL|POSTGRES|DB_/i.test(name)) {
            vi.stubEnv(name, undefined);
        }
    }
});

afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(project, { recursive: true, force: true });
});

const table = (name: string) => `CREATE TABLE ${name} (id int)`;

describe('schema files', () => {
    it('are found, and what is not a schema is not', async () => {
        await write({
            'prisma/schema.prisma': 'datasource db {\n provider = "mysql"\n}',
            'mongo/schema.prisma': 'datasource db {\n provider = "mongodb"\n}',
            'db/schema.sql': table('a'),
            'db/seed.sql': 'INSERT INTO a VALUES (1)',
            'db/shop.dbml': 'Table a { id int }',
            'tests/fixtures/old.sql': table('b'),
            'drizzle/0000_first.sql': table('a'),
            'node_modules/x/schema.sql': table('x'),
            '.cache/schema.sql': table('x'),
            'windows.sql': Buffer.from(`\ufeff${table('w')}`, 'utf16le'),
        });
        expect(await idsOf()).toEqual([
            'prisma:prisma/schema.prisma',
            'migrations:drizzle',
            'sql:windows.sql',
            'sql:db/schema.sql',
            'dbml:db/shop.dbml',
            'sql:tests/fixtures/old.sql',
        ]);
        expect(
            (await readSource(project, { id: 'sql:windows.sql' }))?.text
        ).toBe(table('w'));
        expect(await readSource(project, { id: 'sql:../x.sql' })).toBe(
            undefined
        );
    });

    it('can be beside the app in the same repository', async () => {
        await write({
            '.git/HEAD': '',
            'apps/web/package.json': '{}',
            'packages/db/schema.sql': table('a'),
        });
        const app = path.join(project, 'apps', 'web');
        expect(await idsOf(app)).toEqual(['sql:../../packages/db/schema.sql']);
        expect(
            await readSource(app, { id: 'sql:../../packages/db/schema.sql' })
        ).toMatchObject({ method: 'ddl', text: table('a') });
    });

    it('of a Prisma folder belong together', async () => {
        await write({
            'prisma/schema/main.prisma':
                'datasource db {\n provider = "sqlite"\n}',
            'prisma/schema/user.prisma': 'model User {\n id Int @id\n}',
        });
        expect((await listSources(project)).files).toEqual([
            {
                id: 'prisma:prisma/schema',
                kind: 'prisma',
                path: 'prisma/schema',
                fileCount: 2,
            },
        ]);
        expect(
            await readSource(project, { id: 'prisma:prisma/schema' })
        ).toMatchObject({
            method: 'ddl',
            databaseType: DatabaseType.SQLITE,
            text: expect.stringContaining('CREATE TABLE "User"'),
        });
    });

    const prisma = (model: string) =>
        `datasource db {\n provider = "mysql"\n}\nmodel ${model} {\n id Int @id\n}`;

    it('of two Prisma databases stay apart', async () => {
        await write({
            'a/schema.prisma': prisma('Shop'),
            'a/log.prisma': prisma('Log'),
            'b/schema.prisma': prisma('Main'),
            'b/tenant/schema.prisma': prisma('Tenant'),
            'b/tenant/user.prisma': 'model User {\n id Int @id\n}',
        });
        const tables: Record<string, string[]> = {};
        for (const id of await idsOf()) {
            const { text = '' } = (await readSource(project, { id })) ?? {};
            tables[id] = [...text.matchAll(/CREATE TABLE `(\w+)`/g)].map(
                ([, name]) => name
            );
        }
        expect(tables).toEqual({
            'prisma:a/log.prisma': ['Log'],
            'prisma:a/schema.prisma': ['Shop'],
            'prisma:b/schema.prisma': ['Main'],
            'prisma:b/tenant': ['Tenant', 'User'],
        });
    });

    it.each<[string, Record<string, string>, Record<string, string>]>([
        [
            'beside the schema',
            {
                'prisma/schema.prisma': prisma('A'),
                'prisma/migrations/migration_lock.toml': '',
                'prisma/migrations/1_a/migration.sql': table('A'),
            },
            { 'prisma/migrations': 'prisma/schema.prisma' },
        ],
        [
            'beside the folder of the schema',
            {
                'prisma/schema/main.prisma': prisma('A'),
                'prisma/schema/b.prisma': 'model B {\n id Int @id\n}',
                'prisma/migrations/migration_lock.toml': '',
                'prisma/migrations/1_a/migration.sql': table('A'),
            },
            { 'prisma/migrations': 'prisma/schema' },
        ],
        [
            'of two databases',
            {
                'prisma/schema.prisma': prisma('A'),
                'prisma/migrations/migration_lock.toml': '',
                'prisma/migrations/1_a/migration.sql': table('A'),
                'prisma/log/schema.prisma': prisma('B'),
                'prisma/log/migrations/migration_lock.toml': '',
                'prisma/log/migrations/1_b/migration.sql': table('B'),
            },
            {
                'prisma/migrations': 'prisma/schema.prisma',
                'prisma/log/migrations': 'prisma/log/schema.prisma',
            },
        ],
        [
            'of another tool',
            {
                'db/schema.prisma': prisma('A'),
                'db/migrations/1_a/migration.sql': table('A'),
            },
            {},
        ],
        [
            'that could be of either schema',
            {
                'db/a.prisma': prisma('A'),
                'db/b.prisma': prisma('B'),
                'db/migrations/migration_lock.toml': '',
                'db/migrations/1_a/migration.sql': table('A'),
            },
            {},
        ],
    ])('tell which migrations Prisma made: %s', async (_, files, expected) => {
        await write(files);
        const madeFrom = (await listSources(project)).files.flatMap(
            ({ path, madeFrom }) => (madeFrom ? [[path, madeFrom]] : [])
        );
        expect(Object.fromEntries(madeFrom)).toEqual(expected);
    });

    it.each<[string, Record<string, string>, string, string[]]>([
        [
            'Prisma',
            {
                'm/20260201_b/migration.sql': table('b'),
                'm/20260101_a/migration.sql': `${table('a')}; -- done`,
                'm/migration_lock.toml': 'provider = "mysql"',
            },
            'migrations:m',
            ['a', 'b'],
        ],
        [
            'golang-migrate',
            {
                'm/2_b.up.sql': table('b'),
                'm/2_b.down.sql': 'DROP TABLE b',
                'm/10_c.up.sql': table('c'),
                'm/1_a.up.sql': table('a'),
            },
            'migrations:m',
            ['a', 'b', 'c'],
        ],
        [
            'Flyway',
            {
                'm/V1__a.sql': table('a'),
                'm/V1_1__b.sql': table('b'),
                'm/V10__d.sql': table('d'),
                'm/V2__c.sql': table('c'),
                'm/U2__c.sql': 'DROP TABLE c',
                'm/R__view.sql': table('last'),
            },
            'migrations:m',
            ['a', 'b', 'c', 'd', 'last'],
        ],
        [
            'goose',
            {
                'm/001_a.sql': `-- +goose Up\n${table('a')};\n-- +goose Down\n${table('no')};`,
                'm/002_b.sql': `-- +goose Up\n${table('b')};\n-- +goose Down\n${table('no')};`,
            },
            'migrations:m',
            ['a', 'b'],
        ],
        [
            'dbmate, whose undo part can come first',
            {
                'm/001_a.sql': `-- migrate:down\n${table('no')};\n-- migrate:up\n${table('a')};`,
            },
            'migrations:m',
            ['a'],
        ],
        [
            'a comment that only looks like an undo part',
            { 'm/001_a.sql': `-- down here is a table\n${table('a')};` },
            'migrations:m',
            ['a'],
        ],
    ])('of %s come in order', async (_, files, id, tables) => {
        await write(files);
        expect(await idsOf()).toEqual([id]);
        const { text = '', databaseType } =
            (await readSource(project, { id })) ?? {};
        expect(
            [...text.matchAll(/CREATE TABLE (\w+)[^;]*;/g)].map(
                ([, name]) => name
            )
        ).toEqual(tables);
        expect(databaseType).toBe(
            'm/migration_lock.toml' in files ? DatabaseType.MYSQL : undefined
        );
    });
});

describe('the settings of a database', () => {
    const databasesOf = async () =>
        (await listSources(project)).databases.map(
            ({ databaseType, address, origin }) =>
                `${databaseType} ${address} (${origin})`
        );

    it('are found in .env files, without showing the password', async () => {
        await write({
            '.env': [
                'DB_USER=root',
                'DATABASE_URL="mysql://${DB_USER}:secret@localhost/shop"',
                'SHADOW_DATABASE_URL=mysql://root:secret@localhost/shadow',
                'REDIS_URL=redis://localhost:6379',
                'APP_NAME=shop',
                'APP_HOST=localhost',
            ].join('\n'),
            // The later file wins
            'api/.env': 'DB_HOST=db\nDB_DATABASE=laravel\nDB_USERNAME=sail',
            'api/.env.local':
                'DB_CONNECTION=pgsql\nDB_HOST=127.0.0.1\nDB_PASSWORD=secret',
            '.env.production': 'DATABASE_URL=mysql://root@live.example/shop',
            '.env.example': 'DATABASE_URL=mysql://root@example/shop',
        });
        const found = JSON.stringify(await listSources(project));
        expect(found).not.toContain('secret');
        expect(await databasesOf()).toEqual([
            'mysql root@localhost:3306/shop (.env, DATABASE_URL)',
            'postgresql sail@127.0.0.1:5432/laravel (api/.env, DB_…)',
        ]);
    });

    it('take the kind of database from the driver when nothing else tells', async () => {
        await write({
            '.env': 'DB_HOST=localhost\nDB_NAME=shop\nDB_USER=me',
            'package.json': '{ "dependencies": { "pg": "8" } }',
        });
        expect(await databasesOf()).toEqual([
            'postgresql me@localhost:5432/shop (.env, DB_…)',
        ]);
    });

    it('are found for Sequelize and in the environment', async () => {
        await write({
            'config/config.json': JSON.stringify({
                development: {
                    username: 'root',
                    password: null,
                    database: 'dev',
                    host: '127.0.0.1',
                    dialect: 'mysql',
                },
                production: { database: 'live', host: 'live.example' },
            }),
        });
        vi.stubEnv('PGHOST', 'localhost');
        vi.stubEnv('PGDATABASE', 'other');
        expect(await databasesOf()).toEqual([
            'mysql root@127.0.0.1:3306/dev (config/config.json, SEQUELIZE_…)',
            'postgresql localhost:5432/other (environment, PG_…)',
        ]);
    });

    it.each<[string, object | undefined]>([
        [
            'postgres://me:p@ss/w#rd@db.example:6543/shop?sslmode=require',
            {
                databaseType: 'postgresql',
                host: 'db.example',
                port: 6543,
                user: 'me',
                password: 'p@ss/w#rd',
                database: 'shop',
                ssl: 'on',
            },
        ],
        [
            'jdbc:mysql://localhost/shop?user=me&password=a%20b',
            { host: 'localhost', port: 3306, user: 'me', password: 'a b' },
        ],
        [
            'postgresql+asyncpg://me@[::1]:5433/shop',
            { host: '::1', port: 5433, database: 'shop' },
        ],
        [
            'postgresql://me@/shop?host=/var/run/postgresql',
            { socket: '/var/run/postgresql', database: 'shop' },
        ],
        [
            'sqlserver://localhost:1433;database=shop;user=sa;password={a;b};encrypt=true',
            { databaseType: 'sql_server', user: 'sa', ssl: 'on' },
        ],
        ['mysql://root@localhost:3306', undefined],
        ['postgresql://USER:PASSWORD@HOST:PORT/DATABASE', undefined],
        ['prisma+postgres://localhost:51213/?api_key=abc', undefined],
        ['mongodb://localhost/shop', undefined],
        ['https://example.com/shop', undefined],
    ])('are read from %s', (address, expected) => {
        const connection = parseDatabaseUrl(address);
        if (expected) expect(connection).toMatchObject(expected);
        else expect(connection).toBeUndefined();
    });
});

describe('a database', () => {
    const makeSQLite = async (name: string) => {
        await mkdir(path.dirname(path.join(project, name)), {
            recursive: true,
        });
        const database = new DatabaseSync(path.join(project, name));
        database.exec(
            'CREATE TABLE users (id INTEGER PRIMARY KEY); CREATE TABLE django_migrations (id INTEGER);'
        );
        database.close();
    };

    it('in an SQLite file is found and read', async () => {
        await makeSQLite('data/app.sqlite3');
        await write({ 'data/other.db': 'not a database' });
        const { databases } = await listSources(project);
        expect(databases).toEqual([
            {
                id: 'sqlite:data/app.sqlite3',
                databaseType: 'sqlite',
                address: 'data/app.sqlite3',
                origin: undefined,
            },
        ]);
        const schema = await readSource(project, { id: databases[0].id });
        expect(schema).toMatchObject({
            method: 'query',
            databaseType: 'sqlite',
        });
        // Not the one in which Django notes its migrations
        expect(
            JSON.parse(schema!.text).tables.map(
                ({ table }: { table: string }) => table
            )
        ).toEqual(['users']);
    });

    it('can be named by its address', async () => {
        await makeSQLite('app.db');
        for (const address of [
            'app.db',
            'file:./app.db',
            'sqlite:///app.db',
            `sqlite:///${path.join(project, 'app.db')}`,
        ]) {
            expect(parseAddress(address, project), address).toEqual({
                databaseType: 'sqlite',
                file: path.join(project, 'app.db'),
            });
        }
        await expect(
            readSource(project, { address: 'gone.db' })
        ).rejects.toThrow('This is not the address of a database');
    });

    /** A driver that writes down what it was asked, for versions we lack */
    const installDriver = (name: string, version: string) =>
        write({
            'package.json': '{}',
            [`node_modules/${name}/index.js`]: `
                const log = (globalThis.schemaCanvasTestLog = []);
                const answer = (sql) => {
                    log.push(sql);
                    return /VERSION\\(\\)/i.test(sql) ? '${version}' : '{"tables":[{"table":"a"}]}';
                };
                exports.createConnection = (options) => ({
                    connect: (done) => {
                        log.push(options);
                        done(${name === 'mysql2' ? "options.allowPublicKeyRetrieval ? null : new Error('set `allowPublicKeyRetrieval`')" : 'null'});
                    },
                    query: (sql, done) => done(null, [{ value: answer(sql) }]),
                    on: () => {},
                    destroy: () => log.push('closed'),
                });
                exports.Client = class {
                    on() {}
                    async connect() {}
                    async query(sql) { return { rows: [{ value: answer(sql) }] }; }
                    async end() { log.push('closed'); }
                };`,
        });
    const logOf = () =>
        (globalThis as unknown as { schemaCanvasTestLog: unknown[] })
            .schemaCanvasTestLog;

    it.each([
        ['mysql', '11.4.2-MariaDB', 'mariadb', undefined, 'group_concat'],
        ['mysql', '5.7.44-log', 'mysql', 'mysql_5_7', 'MySQL 5.7'],
        ['mysql', '8.0.15', 'mysql', 'mysql_5_7', 'MySQL 5.7'],
        ['mysql', '8.0.36', 'mysql', undefined, 'MySQL 8.0.16'],
        ['pg', 'PostgreSQL 16.2', 'postgresql', undefined, 'PostgreSQL'],
        ['pg', 'CockroachDB CCL v24', 'cockroachdb', undefined, 'crdb'],
    ])(
        'gets the query for its version: %s %s',
        async (driver, version, databaseType, databaseEdition, query) => {
            await installDriver(driver, version);
            const scheme = driver === 'pg' ? 'postgres' : 'mysql';
            const schema = await readSource(project, {
                address: `${scheme}://me@localhost/shop`,
            });
            expect(schema).toEqual({
                method: 'query',
                databaseType,
                databaseEdition,
                text: '{"tables":[{"table":"a"}]}',
            });
            expect(logOf().join('\n')).toContain(query);
            expect(logOf().at(-1)).toBe('closed');
        }
    );

    it('gets the key for a password only from this computer', async () => {
        await installDriver('mysql2', '8.4.0');
        await expect(
            readSource(project, { address: 'mysql://me:x@localhost/shop' })
        ).resolves.toBeDefined();
        const { length } = logOf();
        await expect(
            readSource(project, { address: 'mysql://me:x@db.example/shop' })
        ).rejects.toThrow('?ssl=true');
        const attempts = logOf().slice(length);
        expect(attempts).toHaveLength(1);
        expect(attempts[0]).not.toHaveProperty('allowPublicKeyRetrieval');
    });
});
