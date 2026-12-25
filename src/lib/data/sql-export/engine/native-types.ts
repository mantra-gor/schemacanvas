import { DatabaseType } from '@/lib/domain/database-type';
import type { DBField } from '@/lib/domain/db-field';
import type { DBCustomType } from '@/lib/domain/db-custom-type';
import { dataTypeMap } from '@/lib/data/data-types/data-types';
import { supportsUserTypes } from '@/lib/data/data-types/resolve-type-text';
import {
    findCustomType,
    isDialectTypeName,
    isSerialTypeName,
    parseCanonicalType,
    parseTypeName,
} from './canonical-types';
import { dialectRules, isMySQLFamily, isPostgresFamily } from './dialects';
import { quoteIdentifier } from './identifiers';

const LENGTH_TYPES = new Set([
    'varchar',
    'char',
    'character',
    'character varying',
    'nvarchar',
    'nchar',
    'varbinary',
    'binary',
    'varchar2',
    'nvarchar2',
    'raw',
    'bit',
    'varbit',
    'string',
    'bytes',
    'fixedstring',
]);
const REQUIRED_LENGTH: Partial<Record<DatabaseType, Set<string>>> = {
    [DatabaseType.MYSQL]: new Set(['varchar', 'varbinary']),
    [DatabaseType.MARIADB]: new Set(['varchar', 'varbinary']),
    [DatabaseType.SQL_SERVER]: new Set(['varchar', 'nvarchar', 'varbinary']),
    [DatabaseType.ORACLE]: new Set(['varchar2', 'nvarchar2', 'raw']),
    [DatabaseType.CLICKHOUSE]: new Set(['fixedstring']),
};
const DECIMAL_TYPES = new Set([
    'decimal',
    'numeric',
    'number',
    'dec',
    'bignumeric',
]);

const lowerCaseDialects = new Set([
    DatabaseType.POSTGRESQL,
    DatabaseType.COCKROACHDB,
    DatabaseType.GENERIC,
]);

const CLICKHOUSE_NAMES: Record<string, string> = Object.fromEntries(
    [
        'UInt8',
        'UInt16',
        'UInt32',
        'UInt64',
        'UInt128',
        'UInt256',
        'Int8',
        'Int16',
        'Int32',
        'Int64',
        'Int128',
        'Int256',
        'Float32',
        'Float64',
        'Decimal',
        'Decimal32',
        'Decimal64',
        'Decimal128',
        'Decimal256',
        'Bool',
        'String',
        'FixedString',
        'UUID',
        'Date',
        'Date32',
        'DateTime',
        'DateTime64',
        'Enum',
        'Enum8',
        'Enum16',
        'LowCardinality',
        'Array',
        'JSON',
        'Tuple',
        'Map',
        'Nested',
        'Nullable',
        'IPv4',
        'IPv6',
        'Point',
        'Ring',
        'LineString',
        'MultiLineString',
        'Polygon',
        'MultiPolygon',
        'SimpleAggregateFunction',
        'AggregateFunction',
        'Object',
        'Variant',
        'Dynamic',
        'Interval',
    ].map((name) => [name.toLowerCase(), name])
);

/** Proper-cases ClickHouse type words outside string literals. */
const clickHouseCase = (name: string): string =>
    name
        .split(/('(?:[^'\\]|\\.|'')*')/)
        .map((part, index) =>
            index % 2 === 1
                ? part
                : part.replace(
                      /[A-Za-z_][A-Za-z0-9_]*/g,
                      (word) => CLICKHOUSE_NAMES[word.toLowerCase()] ?? word
                  )
        )
        .join('');

const LITERAL = /('(?:[^'\\]|'')*')/;
const LITERAL_WITH_ESCAPES = /('(?:[^'\\]|\\.|'')*')/s;
const literalOf = (target: DatabaseType) =>
    dialectRules[target].backslashEscapes ? LITERAL_WITH_ESCAPES : LITERAL;

/** `varchar2(20 char)` -> `VARCHAR2(20 CHAR)`, leaving literals alone */
const upperCaseWords = (sql: string, target: DatabaseType): string =>
    sql
        .split(literalOf(target))
        .map((part, index) => (index % 2 === 1 ? part : part.toUpperCase()))
        .join('');

// Letters, digits, spaces and separators only; literals are checked apart
const SAFE_TYPE =
    /^[A-Za-z_][A-Za-z0-9_ ]*(?:[(<][A-Za-z0-9_ ,.=<>()'-]*[)>])?(?: [A-Za-z ]+(?:\(\d+\))?)?(?:\[\d*\])*$/;
// A type the user or an extension created, perhaps in another schema
const USER_TYPE = /^([\w$#-]+\.)?[\w$#-]+(\([\w, -]*\))?$/;
const SAFE_ARGUMENT =
    /^(\d+|max|\d+ (char|byte)|''(\s*=\s*-?\d+)?|[A-Za-z_][\w]*(\([\w, '=-]*\))?)$/i;

const BIGQUERY_QUOTED =
    /'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/gs;

/**
 * STRUCT<`my col` STRING(20) OPTIONS(description="x"), y ARRAY<INT64>>: safe
 * when every bracket is closed by its partner and the first one at the end.
 */
const isNestedBigQueryType = (name: string): boolean => {
    const structure = name.replace(BIGQUERY_QUOTED, 'x');
    if (
        !/^(struct|array|range)\s*<[\w ,.=<>()-]*>$/i.test(structure) ||
        structure.includes('--')
    ) {
        return false;
    }
    const open: string[] = [];
    const last = structure.length - 1;
    return Array.from(structure).every((char, i) => {
        if (char === '<' || char === '(') open.push(char);
        if (char !== '>' && char !== ')') return true;
        const isPartner = open.pop() === (char === '>' ? '<' : '(');
        return isPartner && (open.length === 0) === (i === last);
    });
};

/** ClickHouse has to know what these hold */
const CLICKHOUSE_CONTAINERS: Record<string, string> = {
    array: 'Array(String)',
    lowcardinality: 'LowCardinality(String)',
    map: 'Map(String, String)',
    nullable: 'Nullable(String)',
};
/** Names from the type list of ClickHouse that alone are no column type */
const NO_CLICKHOUSE_COLUMN =
    /^(nested|(simple)?aggregatefunction|object|expression|nothing|interval)$/;

/** CockroachDB has these types, but no arrays of them */
const NO_COCKROACH_ARRAY = /^(jsonb?|tsvector|tsquery)$/;

export interface NativeType {
    sql: string;
    loss?: string;
    /** Not a built-in type, so the database must already have it */
    isUserType?: boolean;
}

/**
 * Names a database accepts that are not offered for it, and whose meaning
 * would change if they were replaced by an equivalent.
 */
const ACCEPTED_NAMES: Partial<Record<DatabaseType, RegExp>> = {
    [DatabaseType.POSTGRESQL]:
        /^(bpchar|name|"char"|interval\b.*|\w+multirange|jsonpath|oid|reg[a-z]+|xid8?|cid|tid|pg_lsn|pg_snapshot|refcursor)$/,
    [DatabaseType.COCKROACHDB]:
        /^(bpchar|name|interval\b.*|citext|hstore|vector)$/,
    [DatabaseType.MYSQL]: /^vector$/,
    [DatabaseType.MARIADB]: /^vector$/,
    [DatabaseType.SQL_SERVER]: /^vector$/,
    // INTEGER is NUMBER(38), REAL is FLOAT(63)
    [DatabaseType.ORACLE]:
        /^(integer|int|smallint|real|double precision|vector)$/,
};

const knownFor = (target: DatabaseType, base: string): boolean =>
    // SQLite takes any words as a type and keeps them
    target === DatabaseType.SQLITE ||
    Boolean(ACCEPTED_NAMES[target]?.test(base)) ||
    dataTypeMap[target].some((type) => type.name.toLowerCase() === base) ||
    isDialectTypeName(base, target) ||
    (isSerialTypeName(base) && isPostgresFamily(target));

const renderUserType = (
    name: string,
    target: DatabaseType
): string | undefined => {
    if (!supportsUserTypes(target) || !USER_TYPE.test(name)) {
        return undefined;
    }
    const [path, args = ''] = name.split(/(?=\()/);
    const parts = path.split('.');
    // Without quotes these mean the same: ltree in PostgreSQL, T in Oracle
    const isPlain = parts.every((part) =>
        target === DatabaseType.ORACLE
            ? /^[A-Z][A-Z0-9_$#]*$/.test(part)
            : isPostgresFamily(target) && /^[a-z_][a-z0-9_$]*$/.test(part)
    );
    return `${isPlain ? path : parts.map((part) => quoteIdentifier(target, part)).join('.')}${args}`;
};

/** Nothing in the text can end the type and start something else */
const isSafeType = (rawName: string, target: DatabaseType): boolean => {
    // What a literal holds is harmless as long as the literal is closed
    const structure = rawName.replaceAll(
        new RegExp(literalOf(target), 'gs'),
        "''"
    );
    if (!SAFE_TYPE.test(structure) || /--|\/\*|;|\\/.test(structure)) {
        return false;
    }
    const isStrict =
        rawName.includes('(') && target !== DatabaseType.CLICKHOUSE;
    return parseTypeName(structure).args.every(
        (arg) =>
            SAFE_ARGUMENT.test(arg) || (!isStrict && /^[\w ()',=-]+$/.test(arg))
    );
};

/**
 * The column type exactly as the user wrote it, for an export to the same
 * dialect. Undefined when the name is unknown or cannot be emitted safely.
 */
export const renderNativeType = (
    field: DBField,
    target: DatabaseType,
    customTypes: readonly DBCustomType[],
    schema: string | null | undefined,
    quoteName: (type: DBCustomType) => string | undefined
): NativeType | undefined => {
    const rawName = field.type.name.trim();
    const custom = findCustomType(rawName, customTypes, schema);
    if (custom) {
        const quoted = quoteName(custom);
        if (!quoted) return undefined;
        const arrays = rawName.match(/(\[\d*\])+$/)?.[0] ?? '';
        return { sql: `${quoted}${arrays || (field.isArray ? '[]' : '')}` };
    }

    const kind = parseCanonicalType(rawName.replace(/\s*\(.*$/, ''), target);
    if (
        kind.kind === 'opaque' &&
        !knownFor(target, parseTypeName(rawName).base)
    ) {
        const sql = renderUserType(rawName, target);
        return sql
            ? { sql: field.isArray ? `${sql}[]` : sql, isUserType: true }
            : undefined;
    }

    const { base, args, arrayDepth } = parseTypeName(rawName);
    const isNested =
        target === DatabaseType.BIGQUERY && isNestedBigQueryType(rawName);
    if (!isNested && !isSafeType(rawName, target)) return undefined;
    // The name of another database: the canonical type finds the equivalent
    if (!knownFor(target, base)) return undefined;

    const depth = Math.max(arrayDepth, field.isArray ? 1 : 0);
    const hasNoArray =
        isSerialTypeName(base) ||
        kind.kind === 'enum' ||
        (target === DatabaseType.COCKROACHDB && NO_COCKROACH_ARRAY.test(base));
    if (depth > 0 && hasNoArray) return undefined;

    let sql = rawName.replace(/(\s*\[\d*\])+$/, '');
    let loss: string | undefined;
    // MySQL writes sizes before these: DECIMAL(10, 2) UNSIGNED
    const modifiers =
        sql.match(/(\s+(unsigned|signed|zerofill))+$/i)?.[0] ?? '';
    if (modifiers) {
        const hasModifiers =
            isMySQLFamily(target) ||
            target === DatabaseType.SQLITE ||
            target === DatabaseType.CLICKHOUSE;
        if (!hasModifiers) return undefined;
        sql = sql.slice(0, -modifiers.length);
    }

    if (!rawName.includes('(') && !rawName.includes('<')) {
        const definition = dataTypeMap[target].find(
            (type) => type.name.toLowerCase() === base
        );
        const takesLength =
            definition?.fieldAttributes?.hasCharMaxLength ??
            LENGTH_TYPES.has(base);
        const length = field.characterMaximumLength?.trim();
        if (takesLength && length) {
            const max = length === '-1' || length.toLowerCase() === 'max';
            if (max && target !== DatabaseType.SQL_SERVER) {
                // MAX only exists on SQL Server
            } else if (max || /^\d+$/.test(length)) {
                sql = `${sql}(${max ? 'MAX' : length})`;
            }
        } else if (
            takesLength &&
            REQUIRED_LENGTH[target]?.has(base) &&
            !length
        ) {
            sql = `${sql}(255)`;
            loss = `${base} has no length; 255 assumed`;
        }
        const takesPrecision =
            Boolean(definition?.fieldAttributes?.precision) ||
            DECIMAL_TYPES.has(base);
        if (takesPrecision && field.precision) {
            sql = `${sql}(${field.precision}${field.scale ? `, ${field.scale}` : target === DatabaseType.CLICKHOUSE ? ', 0' : ''})`;
        }
    }
    sql += modifiers.toLowerCase();

    sql = lowerCaseDialects.has(target)
        ? sql.replace(/^[A-Za-z_ ]+/, (word) => word.toLowerCase())
        : target === DatabaseType.CLICKHOUSE
          ? clickHouseCase(sql)
          : sql.includes('<')
            ? // The fields of a STRUCT keep their case
              sql.replace(/^[A-Za-z_ ]+/, (word) => word.toUpperCase())
            : upperCaseWords(sql, target);

    if (target === DatabaseType.CLICKHOUSE && args.length === 0) {
        const container = CLICKHOUSE_CONTAINERS[base];
        if (container) {
            loss = `${sql} needs to know what it holds; ${container} assumed`;
            sql = container;
        } else if (NO_CLICKHOUSE_COLUMN.test(base)) {
            loss = `ClickHouse has no columns of the type ${sql} alone; stored as String`;
            sql = 'String';
        }
    }

    if (depth > 0) {
        if (
            target === DatabaseType.POSTGRESQL ||
            target === DatabaseType.COCKROACHDB
        ) {
            sql = `${sql}${'[]'.repeat(target === DatabaseType.COCKROACHDB ? 1 : depth)}`;
        } else if (target === DatabaseType.CLICKHOUSE) {
            for (let i = 0; i < depth; i++) sql = `Array(${sql})`;
        } else if (target === DatabaseType.BIGQUERY && depth === 1) {
            sql = `ARRAY<${sql}>`;
        } else {
            return undefined;
        }
    }
    return { sql, loss };
};
