import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { cockroachdbQuery } from '../../src/lib/data/import-metadata/scripts/cockroachdb-script';
import { mariaDBQuery } from '../../src/lib/data/import-metadata/scripts/maria-script';
import { getMySQLQuery } from '../../src/lib/data/import-metadata/scripts/mysql-script';
import { getPostgresQuery } from '../../src/lib/data/import-metadata/scripts/postgres-script';
import { getSQLiteQuery } from '../../src/lib/data/import-metadata/scripts/sqlite-script';
import { sqlServerQuery } from '../../src/lib/data/import-metadata/scripts/sqlserver-script';
import { DatabaseEdition } from '../../src/lib/domain/database-edition';
import { DatabaseType } from '../../src/lib/domain/database-type';
import type { ProjectSchema } from '../../src/lib/project-import/project-source';
import type {
    Connection,
    FileConnection,
    ServerConnection,
} from './connections';

const CONNECT_SECONDS = 10;
const QUERY_SECONDS = 60;

/** Its message is for the user. */
export class DatabaseError extends Error {}

interface Client {
    /** Runs them in one session; the first value that the last one returns */
    query: (...statements: string[]) => Promise<unknown>;
    close: () => unknown;
}

/** Loads a package from the project, which is not one of ours */
type Load = (name: string) => unknown;

/** Undefined when the project does not have the driver */
type Driver<T extends Connection> = (
    connection: T,
    load: Load
) => Promise<Client | undefined>;

const firstValue = (row: unknown): unknown =>
    Object.values((row as object | undefined) ?? {})[0];

/** For drivers, which take one statement at a time */
const inOrder =
    (firstRowOf: (statement: string) => unknown): Client['query'] =>
    async (...statements) => {
        let row: unknown;
        for (const statement of statements) {
            row = await firstRowOf(statement);
        }
        return firstValue(row);
    };

const isThisComputer = ({ host, socket }: ServerConnection): boolean =>
    !!socket || /^(?:localhost|127(?:\.\d+){3}|::1)$/i.test(host);

const wantsPublicKey = (error: unknown): boolean =>
    /allowPublicKeyRetrieval/.test((error as Error).message);

/**
 * MySQL 8 asks for the password in a way that needs a key of the server.
 * Drivers do not fetch it by default: someone in between could send their own
 * and read the password. On one computer nobody is in between.
 */
const withPublicKey = async <T>(
    connection: ServerConnection,
    open: (options: { allowPublicKeyRetrieval?: true }) => Promise<T>
): Promise<T> => {
    try {
        return await open({});
    } catch (error) {
        if (!wantsPublicKey(error)) throw error;
        if (!isThisComputer(connection)) {
            throw new DatabaseError(
                `${connection.host} wants an encrypted connection for this password. Enter the address with ?ssl=true at its end.`
            );
        }
        return open({ allowPublicKeyRetrieval: true });
    }
};

/** mysql and mysql2 are used in the same way */
const mysqlDriver =
    (name: string): Driver<ServerConnection> =>
    async (server, load) => {
        interface MySQL {
            createConnection: (options: object) => {
                connect: (done: (error: Error | null) => void) => void;
                query: (
                    sql: string,
                    done: (error: Error | null, rows: unknown[]) => void
                ) => void;
                on: (event: 'error', listener: () => void) => void;
                destroy: () => void;
            };
        }
        const mysql = load(name) as MySQL | undefined;
        if (!mysql) return undefined;
        const { host, port, user, password, database, ssl, socket } = server;
        const connection = await withPublicKey(server, async (options) => {
            const connection = mysql.createConnection({
                host,
                port,
                user,
                password,
                database,
                socketPath: socket,
                ssl: ssl && { rejectUnauthorized: ssl === 'verify' },
                connectTimeout: CONNECT_SECONDS * 1000,
                ...options,
            });
            // An error without a listener would stop the server of the user
            connection.on('error', () => {});
            await new Promise<void>((resolve, reject) =>
                connection.connect((error) =>
                    error ? reject(error) : resolve()
                )
            );
            return connection;
        });
        return {
            query: inOrder(
                (statement) =>
                    new Promise((resolve, reject) =>
                        connection.query(statement, (error, rows) =>
                            error ? reject(error) : resolve(rows[0])
                        )
                    )
            ),
            close: () => connection.destroy(),
        };
    };

const mariadbDriver: Driver<ServerConnection> = async (server, load) => {
    interface MariaDB {
        createConnection: (options: object) => Promise<{
            query: (sql: string) => Promise<unknown[]>;
            on: (event: 'error', listener: () => void) => void;
            destroy: () => void;
        }>;
    }
    const mariadb = load('mariadb') as MariaDB | undefined;
    if (!mariadb) return undefined;
    const { host, port, user, password, database, ssl, socket } = server;
    const connection = await withPublicKey(server, (options) =>
        mariadb.createConnection({
            host,
            port,
            user,
            password,
            database,
            socketPath: socket,
            ssl: ssl && { rejectUnauthorized: ssl === 'verify' },
            connectTimeout: CONNECT_SECONDS * 1000,
            ...options,
        })
    );
    connection.on('error', () => {});
    return {
        query: inOrder(
            async (statement) => (await connection.query(statement))[0]
        ),
        close: () => connection.destroy(),
    };
};

const pgDriver: Driver<ServerConnection> = async (
    { host, port, user, password, database, ssl, socket },
    load
) => {
    interface Postgres {
        Client: new (options: object) => {
            connect: () => Promise<void>;
            query: (sql: string) => Promise<{ rows: unknown[] }>;
            on: (event: 'error', listener: () => void) => void;
            end: () => Promise<void>;
        };
    }
    const pg = load('pg') as Postgres | undefined;
    if (!pg) return undefined;
    const client = new pg.Client({
        host: socket ?? host,
        port,
        user,
        password,
        database,
        ssl: ssl && { rejectUnauthorized: ssl === 'verify' },
        connectionTimeoutMillis: CONNECT_SECONDS * 1000,
    });
    client.on('error', () => {});
    await client.connect();
    return {
        query: inOrder(
            async (statement) => (await client.query(statement)).rows[0]
        ),
        close: () => client.end(),
    };
};

const postgresDriver: Driver<ServerConnection> = async (
    { host, port, user, password, database, ssl, socket },
    load
) => {
    type Postgres = (options: object) => {
        unsafe: (sql: string) => Promise<unknown[]>;
        end: (options: object) => Promise<void>;
    };
    const postgres = load('postgres') as Postgres | undefined;
    if (!postgres) return undefined;
    const sql = postgres({
        host: socket ?? host,
        port,
        user,
        password,
        database,
        ssl: ssl && { rejectUnauthorized: ssl === 'verify' },
        max: 1,
        connect_timeout: CONNECT_SECONDS,
        onnotice: () => {},
    });
    return {
        query: inOrder(async (statement) => (await sql.unsafe(statement))[0]),
        close: () => sql.end({ timeout: 1 }),
    };
};

const mssqlDriver: Driver<ServerConnection> = async (
    { host, port, user, password, database, ssl },
    load
) => {
    interface SQLServer {
        ConnectionPool: new (options: object) => {
            connect: () => Promise<unknown>;
            request: () => {
                query: (sql: string) => Promise<{ recordset: unknown[] }>;
            };
            on: (event: 'error', listener: () => void) => void;
            close: () => Promise<void>;
        };
    }
    const mssql = load('mssql') as SQLServer | undefined;
    if (!mssql) return undefined;
    const pool = new mssql.ConnectionPool({
        server: host,
        port,
        user,
        password,
        database,
        connectionTimeout: CONNECT_SECONDS * 1000,
        requestTimeout: QUERY_SECONDS * 1000,
        options: {
            encrypt: !!ssl,
            // A server for development has a certificate that it made itself
            trustServerCertificate: ssl !== 'verify',
        },
    });
    pool.on('error', () => {});
    await pool.connect();
    return {
        query: inOrder(
            async (statement) =>
                (await pool.request().query(statement)).recordset[0]
        ),
        close: () => pool.close(),
    };
};

const nodeSQLiteDriver: Driver<FileConnection> = async ({ file }) => {
    // Node 20 does not have it
    const sqlite = process.getBuiltinModule?.('node:sqlite');
    if (!sqlite) return undefined;
    const database = new sqlite.DatabaseSync(file, { readOnly: true });
    return {
        query: inOrder((statement) => database.prepare(statement).get()),
        close: () => database.close(),
    };
};

const betterSQLiteDriver: Driver<FileConnection> = async ({ file }, load) => {
    type SQLite = new (
        file: string,
        options: object
    ) => {
        prepare: (sql: string) => { get: () => unknown };
        close: () => void;
    };
    const Database = load('better-sqlite3') as SQLite | undefined;
    if (!Database) return undefined;
    const database = new Database(file, { readonly: true });
    return {
        query: inOrder((statement) => database.prepare(statement).get()),
        close: () => database.close(),
    };
};

/** A command-line client. The password never becomes one of its arguments. */
const command =
    <T extends Connection>(
        name: string,
        argumentsFor: (connection: T) => string[],
        environmentFor: (
            connection: T
        ) => Record<string, string | undefined> = () => ({})
    ): Driver<T> =>
    async (connection) => {
        const run = (args: string[], input: string) =>
            new Promise<string>((resolve, reject) => {
                const child = spawn(name, args, {
                    env: { ...process.env, ...environmentFor(connection) },
                    windowsHide: true,
                    timeout: QUERY_SECONDS * 1000,
                });
                const output: Buffer[] = [];
                const errors: Buffer[] = [];
                child.stdout.on('data', (data) => output.push(data));
                child.stderr.on('data', (data) => errors.push(data));
                // It can end before it has read everything
                child.stdin.on('error', () => {});
                child.on('error', reject);
                child.on('close', (code) =>
                    code === 0
                        ? resolve(Buffer.concat(output).toString('utf8').trim())
                        : reject(
                              new Error(
                                  Buffer.concat(errors)
                                      .toString('utf8')
                                      .trim() || `${name} did not finish`
                              )
                          )
                );
                child.stdin.end(input);
            });

        try {
            await run(['--version'], '');
        } catch {
            return undefined;
        }
        return {
            query: (...statements) =>
                run(
                    argumentsFor(connection),
                    statements
                        .map((statement) => statement.replace(/;?\s*$/, ';\n'))
                        .join('')
                ),
            close: () => {},
        };
    };

const mysqlCommand = (name: string) =>
    command<ServerConnection>(
        name,
        ({ host, port, user, database, ssl, socket }) => [
            ...(socket
                ? [`--socket=${socket}`]
                : // Without this "localhost" means the socket of the server
                  [`--host=${host}`, `--port=${port}`, '--protocol=TCP']),
            ...(user ? [`--user=${user}`] : []),
            ...(ssl
                ? [name === 'mariadb' ? '--ssl' : '--ssl-mode=REQUIRED']
                : []),
            `--connect-timeout=${CONNECT_SECONDS}`,
            '--default-character-set=utf8mb4',
            '--batch',
            '--raw',
            '--skip-column-names',
            `--database=${database}`,
        ],
        ({ password }) => ({ MYSQL_PWD: password })
    );

const psqlCommand = command<ServerConnection>(
    'psql',
    ({ host, port, user, database, socket }) => [
        '--no-psqlrc',
        '--no-password',
        '--quiet',
        '--tuples-only',
        '--no-align',
        '--set=ON_ERROR_STOP=1',
        `--host=${socket ?? host}`,
        `--port=${port}`,
        ...(user ? [`--username=${user}`] : []),
        `--dbname=${database}`,
    ],
    ({ password, ssl }) => ({
        PGPASSWORD: password,
        PGCONNECT_TIMEOUT: String(CONNECT_SECONDS),
        PGCLIENTENCODING: 'UTF8',
        ...(ssl ? { PGSSLMODE: 'require' } : {}),
    })
);

const sqliteCommand = command<FileConnection>('sqlite3', ({ file }) => [
    '-readonly',
    '-batch',
    '-noheader',
    '-list',
    file,
]);

const MYSQL_DRIVERS = [
    mysqlDriver('mysql2'),
    mariadbDriver,
    mysqlDriver('mysql'),
    mysqlCommand('mysql'),
    mysqlCommand('mariadb'),
];
const POSTGRES_DRIVERS = [pgDriver, postgresDriver, psqlCommand];

interface Engine {
    drivers: Driver<ServerConnection>[];
    /** What to install when the project has none of them */
    needs: string;
}

const MYSQL: Engine = {
    drivers: MYSQL_DRIVERS,
    needs: 'the package mysql2 in your project, or the mysql command',
};
const POSTGRES: Engine = {
    drivers: POSTGRES_DRIVERS,
    needs: 'the package pg in your project, or the psql command',
};
const ENGINES: Partial<Record<DatabaseType, Engine>> = {
    [DatabaseType.MYSQL]: MYSQL,
    [DatabaseType.MARIADB]: MYSQL,
    [DatabaseType.POSTGRESQL]: POSTGRES,
    [DatabaseType.COCKROACHDB]: POSTGRES,
    [DatabaseType.SQL_SERVER]: {
        drivers: [mssqlDriver],
        needs: 'the package mssql in your project',
    },
};

/** Looks in every folder with a package.json, as pnpm hides packages */
const loadFrom =
    (folders: string[]): Load =>
    (name) => {
        for (const folder of folders) {
            const require = createRequire(path.join(folder, 'package.json'));
            let file: string;
            try {
                file = require.resolve(name);
            } catch {
                continue;
            }
            const module = require(file);
            return module.default ?? module;
        }
        return undefined;
    };

const connect = async (connection: Connection, load: Load): Promise<Client> => {
    if ('file' in connection) {
        for (const driver of [
            nodeSQLiteDriver,
            betterSQLiteDriver,
            sqliteCommand,
        ]) {
            const client = await driver(connection, load);
            if (client) return client;
        }
        throw new DatabaseError(
            'Reading an SQLite file needs Node 22.13 or newer, the package better-sqlite3 in your project, or the sqlite3 command.'
        );
    }
    const engine = ENGINES[connection.databaseType]!;
    let tooOld: unknown;
    for (const driver of engine.drivers) {
        try {
            const client = await driver(connection, load);
            if (client) return client;
        } catch (error) {
            // The package "mysql" cannot sign in to MySQL 8, the others can
            const { code } = error as NodeJS.ErrnoException;
            if (code !== 'ER_NOT_SUPPORTED_AUTH_MODE') throw error;
            tooOld = error;
        }
    }
    if (tooOld) throw tooOld;
    throw new DatabaseError(`Reading this database needs ${engine.needs}.`);
};

const describeError = (error: unknown, connection: Connection): string => {
    const { code, message, errors } = error as NodeJS.ErrnoException & {
        errors?: NodeJS.ErrnoException[];
    };
    const reason = `${code ?? errors?.[0]?.code ?? ''} ${message}`;
    if ('file' in connection) return message;

    const { host, port, socket } = connection;
    const place = socket ?? `${host}:${port}`;
    // Drivers have the code, command-line clients only a sentence
    if (
        /ENOTFOUND|EAI_AGAIN|could not translate host|unknown .*server host/i.test(
            reason
        )
    ) {
        return `There is no server named "${host}". If this name only works inside Docker, enter the address that works on this computer, such as localhost.`;
    }
    if (
        /ECONNREFUSED|ENOENT|connection refused|can't connect to|could not connect/i.test(
            reason
        )
    ) {
        return `Nothing answers at ${place}. Start your database and try again.`;
    }
    if (/ETIMEDOUT|CONNECT_TIMEOUT|timed? ?out|timeout expired/i.test(reason)) {
        return `${place} did not answer in time.`;
    }
    return message || reason.trim();
};

/** The tables in which migration tools note what they have done */
const BOOKKEEPING = new Set([
    '_prisma_migrations',
    '__drizzle_migrations',
    'typeorm_metadata',
    'SequelizeMeta',
    'knex_migrations',
    'knex_migrations_lock',
    'kysely_migration',
    'kysely_migration_lock',
    'mikro_orm_migrations',
    'pgmigrations',
    'django_migrations',
    'alembic_version',
    'schema_migrations',
    'ar_internal_metadata',
    'flyway_schema_history',
    'DATABASECHANGELOG',
    'DATABASECHANGELOGLOCK',
    '__EFMigrationsHistory',
    '__diesel_schema_migrations',
    '_sqlx_migrations',
    'goose_db_version',
]);

const withoutBookkeeping = (result: unknown): string => {
    const metadata = typeof result === 'string' ? JSON.parse(result) : result;
    for (const [key, list] of Object.entries(metadata ?? {})) {
        // Some versions of SQLite return the lists as text
        const items =
            typeof list === 'string' && list.startsWith('[')
                ? JSON.parse(list)
                : list;
        if (Array.isArray(items)) {
            metadata[key] = items.filter(
                (item) => !BOOKKEEPING.has(item?.table)
            );
        }
    }
    return JSON.stringify(metadata);
};

/** The version decides, as settings often say MySQL for MariaDB */
const chooseQuery = async (
    { databaseType }: Connection,
    client: Client
): Promise<{
    databaseType: DatabaseType;
    databaseEdition?: DatabaseEdition;
    statements: string[];
}> => {
    switch (databaseType) {
        case DatabaseType.MYSQL:
        case DatabaseType.MARIADB: {
            const version = String(await client.query('SELECT VERSION()'));
            if (/mariadb/i.test(version)) {
                return {
                    databaseType: DatabaseType.MARIADB,
                    statements: mariaDBQuery.split(/;\n/),
                };
            }
            // Check constraints exist since 8.0.16
            const isOld = /^5\.|^8\.0\.([0-9]|1[0-5])(?!\d)/.test(version);
            const databaseEdition = isOld
                ? DatabaseEdition.MYSQL_5_7
                : undefined;
            return {
                databaseType: DatabaseType.MYSQL,
                databaseEdition,
                statements: [getMySQLQuery({ databaseEdition })],
            };
        }
        case DatabaseType.POSTGRESQL:
        case DatabaseType.COCKROACHDB: {
            const version = String(await client.query('SELECT version()'));
            return /cockroach/i.test(version)
                ? {
                      databaseType: DatabaseType.COCKROACHDB,
                      statements: [cockroachdbQuery],
                  }
                : {
                      databaseType: DatabaseType.POSTGRESQL,
                      statements: [getPostgresQuery()],
                  };
        }
        case DatabaseType.SQL_SERVER:
            return { databaseType, statements: [sqlServerQuery] };
        default:
            return { databaseType, statements: [getSQLiteQuery()] };
    }
};

const within = async <T>(seconds: number, work: Promise<T>): Promise<T> => {
    let timer: NodeJS.Timeout;
    const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(
            () => reject(new Error('timeout expired')),
            seconds * 1000
        );
    });
    return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
};

/**
 * Reads the schema with a driver or a command that is already there. It runs
 * the queries that the editor shows for this database and nothing else.
 */
export const readDatabase = async (
    connection: Connection,
    packageFolders: string[]
): Promise<ProjectSchema> => {
    let client: Client | undefined;
    try {
        client = await connect(connection, loadFrom(packageFolders));
        const openClient = client;
        const read = async (): Promise<ProjectSchema> => {
            const { statements, ...database } = await chooseQuery(
                connection,
                openClient
            );
            const result = await openClient.query(...statements);
            return {
                method: 'query',
                text: withoutBookkeeping(result),
                ...database,
            };
        };
        return await within(QUERY_SECONDS, read());
    } catch (error) {
        throw error instanceof DatabaseError
            ? error
            : new DatabaseError(describeError(error, connection));
    } finally {
        try {
            await client?.close();
        } catch {
            // It is gone already
        }
    }
};
