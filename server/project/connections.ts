import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { DatabaseType } from '../../src/lib/domain/database-type';
import type { ProjectDatabase } from '../../src/lib/project-import/project-source';
import { pathFrom, readStart, type ProjectScan } from './scan';

export interface ServerConnection {
    databaseType: DatabaseType;
    host: string;
    port: number;
    user?: string;
    password?: string;
    database: string;
    /** Encrypts the connection; "verify" also checks who answers */
    ssl?: 'on' | 'verify';
    /** The socket of a server on this computer, in the place of host and port */
    socket?: string;
}

export interface FileConnection {
    databaseType: DatabaseType.SQLITE;
    file: string;
}

export type Connection = ServerConnection | FileConnection;

export interface FoundDatabase extends ProjectDatabase {
    connection: Connection;
}

const DEFAULT_PORTS: Partial<Record<DatabaseType, number>> = {
    [DatabaseType.POSTGRESQL]: 5432,
    [DatabaseType.COCKROACHDB]: 26257,
    [DatabaseType.MYSQL]: 3306,
    [DatabaseType.MARIADB]: 3306,
    [DatabaseType.SQL_SERVER]: 1433,
};

/** What ORMs, drivers and frameworks call the databases, first match wins */
const TYPE_NAMES: [RegExp, DatabaseType][] = [
    [/cockroach|crdb/i, DatabaseType.COCKROACHDB],
    [/postg|^pg|^psql/i, DatabaseType.POSTGRESQL],
    [/maria/i, DatabaseType.MARIADB],
    [/mysql/i, DatabaseType.MYSQL],
    [/mssql|sql_?server|sqlsrv|tedious/i, DatabaseType.SQL_SERVER],
    [/sqlite|^file$/i, DatabaseType.SQLITE],
];

const typeNamed = (name = ''): DatabaseType | undefined =>
    TYPE_NAMES.find(([pattern]) => pattern.test(name))?.[1];

const decode = (text: string | undefined): string | undefined => {
    try {
        return text && decodeURIComponent(text);
    } catch {
        // A password with a percent sign that nobody encoded
        return text;
    }
};

/** From sslmode, ssl-mode, ssl, sslaccept and encrypt, whoever reads them */
const sslOf = (params: Map<string, string>): ServerConnection['ssl'] => {
    const value = (
        params.get('sslmode') ??
        params.get('ssl-mode') ??
        params.get('ssl_mode') ??
        params.get('sslaccept') ??
        params.get('ssl') ??
        params.get('encrypt') ??
        ''
    ).toLowerCase();
    if (!value || /^(disabled?|false|0|no|prefer(red)?|allow)$/.test(value)) {
        return undefined;
    }
    return /verify|strict/.test(value) ||
        /"rejectunauthorized":true/.test(value)
        ? 'verify'
        : 'on';
};

/** ;database=shop;user=sa, as Prisma and Java write it for SQL Server */
const parseSettings = (text: string): Map<string, string> =>
    new Map(
        text
            .split(';')
            .map((pair) => /^\s*([^=]+?)\s*=\s*\{?(.*?)\}?\s*$/.exec(pair))
            .filter((match) => match !== null)
            .map(([, key, value]) => [
                key.toLowerCase().replace(/\s/g, ''),
                value,
            ])
    );

/**
 * Understands what people put into DATABASE_URL, whatever reads it there:
 * also jdbc:mysql://, postgresql+asyncpg:// and passwords that are not
 * encoded, which new URL() refuses.
 */
export const parseDatabaseUrl = (
    text: string
): ServerConnection | undefined => {
    const match =
        /^(?:jdbc:)?([a-z][a-z\d]*)(?:\+\w+)?:\/\/(?:([^:@/]*)(?::(.*))?@)?(\[[^\]]+\]|[^:/?#;@]*)(?::(\d+))?(?:\/([^?;]*))?(?:\?(.*)|(;.*))?$/i.exec(
            text.trim()
        );
    if (!match) return undefined;
    const [, scheme, user, password, host, port, database, query, settings] =
        match;
    const databaseType = typeNamed(scheme);
    if (!databaseType || databaseType === DatabaseType.SQLITE) return undefined;

    const params = settings
        ? parseSettings(settings)
        : new Map(
              [...new URLSearchParams(query)].map(([key, value]) => [
                  key.toLowerCase(),
                  value,
              ])
          );
    const name =
        decode(database) ||
        params.get('database') ||
        params.get('databasename');
    if (!name) return undefined;
    // PostgreSQL has the folder of its socket in the place of a host
    const socket =
        params.get('socket') ??
        params.get('socketpath') ??
        (params.get('host')?.startsWith('/') ? params.get('host') : undefined);
    return {
        databaseType,
        host:
            host.replace(/^\[|\]$/g, '') ||
            (socket ? undefined : params.get('host')) ||
            'localhost',
        port: Number(port) || DEFAULT_PORTS[databaseType]!,
        user:
            decode(user) ||
            params.get('user') ||
            params.get('username') ||
            undefined,
        password: decode(password) || params.get('password') || undefined,
        database: name,
        ssl: sslOf(params),
        socket,
    };
};

/** For what is typed in: an address, or the file of an SQLite database */
export const parseAddress = (
    text: string,
    root: string
): Connection | undefined => {
    const server = parseDatabaseUrl(text);
    if (server) return server;
    const name = text
        .trim()
        .replace(/^(?:jdbc:)?(?:sqlite3?|file):(?:\/\/)?/i, '')
        .replace(/\?.*$/, '');
    // sqlite:///my.db is in the folder of the project for some, and not for
    // others
    const file = [name, name.replace(/^\/+/, '')]
        .filter((name) => name && !name.includes('://'))
        .map((name) => path.resolve(root, name))
        .find((file) => existsSync(file));
    return file ? { databaseType: DatabaseType.SQLITE, file } : undefined;
};

interface Setting {
    value: string;
    origin: string;
}
type Settings = Map<string, Setting>;

/** Variables that belong to a database: DB_HOST, MYSQL_USER, PGDATABASE */
const DATABASE_PREFIX =
    /(?:^|_)(?:DB|DATABASE|MYSQL|MARIADB|PG|POSTGRES|POSTGRESQL|PSQL|MSSQL|SQL|SQLSERVER|COCKROACH|TYPEORM|SEQUELIZE|KNEX|RDS)\d*(?:_|$)/i;
const PARTS: [part: string, names: string][] = [
    ['host', 'HOSTNAME|HOST|SERVER'],
    ['port', 'PORT'],
    ['user', 'USERNAME|USER'],
    ['password', 'PASSWORD|PASSWD|PASS|PWD'],
    ['database', 'DATABASE|DBNAME|NAME|DB'],
    ['type', 'CONNECTION|DIALECT|TYPE|DRIVER|ENGINE|CLIENT'],
];

type PartValues = Partial<Record<string, Setting>>;

const connectionFromParts = (
    prefix: string,
    { host, port, user, password, database, type }: PartValues,
    likelyType: DatabaseType | undefined
): ServerConnection | undefined => {
    // Without these two it is about something else
    if (!database?.value || !(host?.value || user?.value)) return undefined;
    const portNumber = Number(port?.value);
    const databaseType =
        typeNamed(type?.value) ??
        typeNamed(prefix) ??
        (Object.entries(DEFAULT_PORTS).find(
            ([, port]) => port === portNumber && port !== 3306
        )?.[0] as DatabaseType | undefined) ??
        likelyType ??
        (portNumber === 3306 ? DatabaseType.MYSQL : undefined);
    if (!databaseType || databaseType === DatabaseType.SQLITE) return undefined;
    return {
        databaseType,
        host: host?.value || 'localhost',
        port: portNumber || DEFAULT_PORTS[databaseType]!,
        user: user?.value || undefined,
        password: password?.value || undefined,
        database: database.value,
    };
};

const readSettings = (
    settings: Settings,
    likelyType: DatabaseType | undefined
): { connection: ServerConnection; origin: string }[] => {
    const expand = (value: string): string =>
        value.replace(
            /\$\{(\w+)\}|\$(\w+)/g,
            (text, braced, plain) =>
                settings.get(braced ?? plain)?.value ?? text
        );

    const found: { connection: ServerConnection; origin: string }[] = [];
    const groups = new Map<string, PartValues>();
    for (const [key, { value, origin }] of settings) {
        // Prisma empties this one again and again
        if (/SHADOW/i.test(key)) continue;
        const connection = parseDatabaseUrl(expand(value));
        if (connection) {
            const entry = { connection, origin: `${origin}, ${key}` };
            if (key === 'DATABASE_URL') found.unshift(entry);
            else found.push(entry);
            continue;
        }
        for (const [part, names] of PARTS) {
            const prefix = new RegExp(`^(.+?)_?(?:${names})$`, 'i').exec(
                key
            )?.[1];
            if (prefix && DATABASE_PREFIX.test(prefix)) {
                const group = groups.get(prefix) ?? {};
                group[part] = { value: expand(value), origin };
                groups.set(prefix, group);
                break;
            }
        }
    }
    for (const [prefix, parts] of groups) {
        const connection = connectionFromParts(prefix, parts, likelyType);
        if (connection) {
            found.push({
                connection,
                origin: `${parts.database!.origin}, ${prefix}_…`,
            });
        }
    }
    return found;
};

/** Later ones win. None of these is for production. */
const ENV_FILES = [
    '.env',
    '.env.dev',
    '.env.development',
    '.env.local',
    '.env.development.local',
];

const readEnvFiles = async ({ root, files }: ProjectScan) => {
    const folders = new Map<string, Settings>();
    const envFiles = files
        .filter((file) => ENV_FILES.includes(path.basename(file)))
        .sort(
            (a, b) =>
                ENV_FILES.indexOf(path.basename(a)) -
                ENV_FILES.indexOf(path.basename(b))
        );
    for (const file of envFiles) {
        const text = await readFile(file, 'utf8').catch(() => '');
        const folder = path.dirname(file);
        const settings: Settings = folders.get(folder) ?? new Map();
        for (const [key, value = ''] of Object.entries(parseEnv(text))) {
            settings.set(key, { value, origin: pathFrom(root, file) });
        }
        folders.set(folder, settings);
    }
    return folders;
};

/** The file that Sequelize makes: { "development": { "username": ... } } */
const readSequelizeConfig = async (file: string, root: string) => {
    try {
        const { development } = JSON.parse(await readFile(file, 'utf8'));
        const settings: Settings = new Map();
        for (const [key, value] of Object.entries(development)) {
            if (['string', 'number'].includes(typeof value)) {
                settings.set(`SEQUELIZE_${key.toUpperCase()}`, {
                    value: String(value),
                    origin: pathFrom(root, file),
                });
            }
        }
        return settings;
    } catch {
        // Another file with this common name
        return undefined;
    }
};

const DRIVER_PACKAGES =
    /^(?:mysql2?|mariadb|pg|postgres|@neondatabase\/serverless|mssql|tedious)$/;

/** The database of the driver that a package.json of the project names */
export const likelyDatabaseOf = async ({
    files,
}: ProjectScan): Promise<DatabaseType | undefined> => {
    for (const file of files) {
        if (path.basename(file) !== 'package.json') continue;
        try {
            const { dependencies, devDependencies } = JSON.parse(
                await readFile(file, 'utf8')
            );
            const driver = Object.keys({
                ...dependencies,
                ...devDependencies,
            }).find((name) => DRIVER_PACKAGES.test(name));
            if (driver) {
                return /neon/.test(driver)
                    ? DatabaseType.POSTGRESQL
                    : typeNamed(driver);
            }
        } catch {
            // Such as a template with placeholders
        }
    }
    return undefined;
};

const SQLITE_FILE = /\.(?:db3?|sqlite3?|s3db)$/i;

const isSQLite = async (file: string): Promise<boolean> =>
    (await readStart(file, 16).catch(() => Buffer.alloc(0)))
        .toString('latin1')
        .startsWith('SQLite format 3\0');

export const addressOf = (connection: Connection, root: string): string => {
    if ('file' in connection) return pathFrom(root, connection.file);
    const { host, port, user, database, socket } = connection;
    return `${user ? `${user}@` : ''}${socket ?? `${host}:${port}`}/${database}`;
};

/** Only looks for settings. Nothing here connects to anything. */
export const findDatabases = async (
    scan: ProjectScan
): Promise<FoundDatabase[]> => {
    const { root, files } = scan;
    const likelyType = await likelyDatabaseOf(scan);
    const all: Settings[] = [...(await readEnvFiles(scan)).values()];
    for (const file of files) {
        if (/(?:^|[\\/])config[\\/]config\.json$/.test(file)) {
            const settings = await readSequelizeConfig(file, root);
            if (settings) all.push(settings);
        }
    }
    all.push(
        new Map(
            Object.entries(process.env).map(([key, value = '']) => [
                key,
                { value, origin: 'environment' },
            ])
        )
    );

    const databases = new Map<string, FoundDatabase>();
    for (const settings of all) {
        for (const { connection, origin } of readSettings(
            settings,
            likelyType
        )) {
            const { databaseType } = connection;
            const address = addressOf(connection, root);
            const id = `${databaseType}:${address}`;
            // The same one can be in several files; the nearest one counts
            if (!databases.has(id)) {
                databases.set(id, {
                    id,
                    databaseType,
                    address,
                    origin,
                    connection,
                });
            }
        }
    }
    for (const file of files) {
        if (SQLITE_FILE.test(file) && (await isSQLite(file))) {
            const connection: FileConnection = {
                databaseType: DatabaseType.SQLITE,
                file,
            };
            const address = addressOf(connection, root);
            databases.set(`sqlite:${address}`, {
                id: `sqlite:${address}`,
                databaseType: DatabaseType.SQLITE,
                address,
                connection,
            });
        }
    }
    return [...databases.values()];
};
