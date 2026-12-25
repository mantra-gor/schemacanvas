import { DatabaseType } from '@/lib/domain/database-type';
import type { ReferentialAction } from '@/lib/domain/db-relationship';

const {
    POSTGRESQL,
    COCKROACHDB,
    MYSQL,
    MARIADB,
    SQL_SERVER,
    SQLITE,
    ORACLE,
    CLICKHOUSE,
    SNOWFLAKE,
    BIGQUERY,
    GENERIC,
} = DatabaseType;

export const dialectLabels: Record<DatabaseType, string> = {
    [GENERIC]: 'Generic SQL',
    [POSTGRESQL]: 'PostgreSQL',
    [MYSQL]: 'MySQL',
    [SQL_SERVER]: 'SQL Server',
    [MARIADB]: 'MariaDB',
    [SQLITE]: 'SQLite',
    [CLICKHOUSE]: 'ClickHouse',
    [COCKROACHDB]: 'CockroachDB',
    [ORACLE]: 'Oracle',
    [SNOWFLAKE]: 'Snowflake',
    [BIGQUERY]: 'BigQuery',
};

export interface DialectRules {
    /** Opening quote, closing quote. */
    quotes: [string, string];
    /** Longest identifier, measured in bytes when `bytes` is set. */
    maxIdentifier: { length: number; bytes?: boolean };
    /** Whether names that differ only by case collide. */
    caseInsensitive: boolean;
    /** Whether a backslash escapes the next character in a string literal. */
    backslashEscapes: boolean;
    /** Named types (CREATE TYPE ... AS ENUM). */
    namedTypes: boolean;
    sequences: boolean;
    /** 'none' drops schemas, 'comment' cannot create them from a script. */
    schemas: 'create' | 'comment' | 'none';
    /**
     * Where index names must be unique: in the whole schema (they live next to
     * tables) or only within their table.
     */
    indexNameScope: 'schema' | 'table';
    foreignKeyNameScope: 'schema' | 'table';
    uniqueConstraints: boolean;
    /** MySQL calls every primary key PRIMARY; BigQuery takes no name */
    namedPrimaryKeys: boolean;
    foreignKeys: 'alter' | 'inline' | 'none';
    onDelete: readonly ReferentialAction[];
    onUpdate: readonly ReferentialAction[];
    /** TRUE / FALSE literals exist. */
    booleanLiterals: boolean;
    /** Tables may be created without any column. */
    emptyTables: boolean;
    /** At most one auto-increment column per table. */
    singleIdentity: boolean;
}

const ALL_ACTIONS: readonly ReferentialAction[] = [
    'no action',
    'restrict',
    'cascade',
    'set null',
    'set default',
];

const ansi: DialectRules = {
    quotes: ['"', '"'],
    maxIdentifier: { length: 128 },
    caseInsensitive: false,
    backslashEscapes: false,
    namedTypes: false,
    sequences: false,
    schemas: 'create',
    indexNameScope: 'schema',
    foreignKeyNameScope: 'schema',
    uniqueConstraints: true,
    namedPrimaryKeys: true,
    foreignKeys: 'alter',
    onDelete: ALL_ACTIONS,
    onUpdate: ALL_ACTIONS,
    booleanLiterals: true,
    emptyTables: false,
    singleIdentity: false,
};

const mysqlRules: DialectRules = {
    ...ansi,
    quotes: ['`', '`'],
    maxIdentifier: { length: 64 },
    caseInsensitive: true,
    backslashEscapes: true,
    indexNameScope: 'table',
    namedPrimaryKeys: false,
    // InnoDB rejects SET DEFAULT
    onDelete: ['no action', 'restrict', 'cascade', 'set null'],
    onUpdate: ['no action', 'restrict', 'cascade', 'set null'],
    singleIdentity: true,
};

const postgresRules: DialectRules = {
    ...ansi,
    maxIdentifier: { length: 63, bytes: true },
    namedTypes: true,
    sequences: true,
    foreignKeyNameScope: 'table',
    emptyTables: true,
};

export const dialectRules: Record<DatabaseType, DialectRules> = {
    [GENERIC]: ansi,
    [POSTGRESQL]: postgresRules,
    [COCKROACHDB]: { ...postgresRules, indexNameScope: 'table' },
    [MYSQL]: mysqlRules,
    [MARIADB]: { ...mysqlRules, sequences: true },
    [SQL_SERVER]: {
        ...ansi,
        quotes: ['[', ']'],
        caseInsensitive: true,
        sequences: true,
        indexNameScope: 'table',
        onDelete: ['no action', 'cascade', 'set null', 'set default'],
        onUpdate: ['no action', 'cascade', 'set null', 'set default'],
        booleanLiterals: false,
        singleIdentity: true,
    },
    [SQLITE]: {
        ...ansi,
        maxIdentifier: { length: 1000 },
        caseInsensitive: true,
        schemas: 'none',
        foreignKeys: 'inline',
        singleIdentity: true,
    },
    [ORACLE]: {
        ...ansi,
        maxIdentifier: { length: 128, bytes: true },
        sequences: true,
        schemas: 'comment',
        onDelete: ['no action', 'cascade', 'set null'],
        onUpdate: ['no action'],
        booleanLiterals: false,
        singleIdentity: true,
    },
    [CLICKHOUSE]: {
        ...ansi,
        quotes: ['`', '`'],
        maxIdentifier: { length: 200 },
        backslashEscapes: true,
        indexNameScope: 'table',
        uniqueConstraints: false,
        namedPrimaryKeys: false,
        foreignKeys: 'none',
        onDelete: [],
        onUpdate: [],
    },
    [SNOWFLAKE]: {
        ...ansi,
        maxIdentifier: { length: 255 },
        backslashEscapes: true,
        sequences: true,
        foreignKeyNameScope: 'table',
    },
    [BIGQUERY]: {
        ...ansi,
        quotes: ['`', '`'],
        maxIdentifier: { length: 300 },
        caseInsensitive: true,
        backslashEscapes: true,
        foreignKeyNameScope: 'table',
        uniqueConstraints: false,
        namedPrimaryKeys: false,
        onDelete: ['no action'],
        onUpdate: ['no action'],
        singleIdentity: true,
    },
};

export const isPostgresFamily = (type: DatabaseType): boolean =>
    type === POSTGRESQL || type === COCKROACHDB;

export const isMySQLFamily = (type: DatabaseType): boolean =>
    type === MYSQL || type === MARIADB;
