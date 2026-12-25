import { DatabaseType } from '@/lib/domain/database-type';
import type { DBField } from '@/lib/domain/db-field';
import {
    DBCustomTypeKind,
    type DBCustomType,
} from '@/lib/domain/db-custom-type';
import { tokenizeExpression } from './tokenizer';

export type SpatialShape =
    | 'geometry'
    | 'geography'
    | 'point'
    | 'linestring'
    | 'polygon'
    | 'multipoint'
    | 'multilinestring'
    | 'multipolygon'
    | 'geometrycollection';

export type TextSize = 'tiny' | 'normal' | 'medium' | 'long';

/**
 * Dialect-neutral description of a column type. Every source type is parsed
 * into this form once and every target renders it once, so a new dialect
 * needs one parser table and one renderer instead of a table per pair.
 */
export type CanonicalType =
    | { kind: 'integer'; bits: number; unsigned?: boolean }
    | { kind: 'decimal'; precision?: number; scale?: number }
    | { kind: 'float'; bits: 32 | 64 }
    | { kind: 'boolean' }
    | { kind: 'bits'; length?: number; varying?: boolean }
    | {
          kind: 'string';
          fixed?: boolean;
          length?: number;
          /** VARCHAR whose length was never set */
          missingLength?: boolean;
          /** Capacity when there is no length */
          size?: TextSize;
      }
    | { kind: 'binary'; fixed?: boolean; length?: number; size?: TextSize }
    | { kind: 'date' }
    | { kind: 'year' }
    | { kind: 'time'; tz?: boolean; precision?: number }
    | {
          kind: 'timestamp';
          tz?: boolean;
          /** Fractional second digits the source column keeps */
          precision?: number;
          /** The precision was written down, not a source default */
          explicit?: boolean;
      }
    | { kind: 'interval' }
    | { kind: 'json' }
    | { kind: 'xml' }
    | { kind: 'uuid' }
    | { kind: 'enum'; values: string[]; type?: DBCustomType }
    | { kind: 'set'; values: string[] }
    | { kind: 'composite'; type: DBCustomType }
    | {
          kind: 'network';
          variant: 'inet' | 'cidr' | 'macaddr' | 'ipv4' | 'ipv6';
      }
    | { kind: 'spatial'; shape: SpatialShape }
    | { kind: 'vector'; length?: number }
    | { kind: 'array'; element: CanonicalType }
    /** No counterpart outside its own database. */
    | { kind: 'opaque'; name: string };

export interface ParsedTypeName {
    /** Lower-case words without arguments, e.g. `timestamp with time zone` */
    base: string;
    args: string[];
    arrayDepth: number;
    unsigned: boolean;
}

const splitArguments = (text: string): string[] => {
    const args: string[] = [];
    let depth = 0;
    let quoted = false;
    let escaped = false;
    let current = '';
    for (const char of text) {
        if (char === "'" && !escaped) quoted = !quoted;
        escaped = quoted && char === '\\' && !escaped;
        if (!quoted && (char === '(' || char === '<')) depth++;
        if (!quoted && (char === ')' || char === '>')) depth--;
        if (!quoted && depth === 0 && char === ',') {
            args.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }
    if (current.trim()) {
        args.push(current.trim());
    }
    return args;
};

export const parseTypeName = (rawName: string): ParsedTypeName => {
    let name = rawName.trim();
    let arrayDepth = 0;
    while (/\[\d*\]$/.test(name)) {
        name = name.replace(/\s*\[\d*\]$/, '');
        arrayDepth++;
    }

    // INTERVAL DAY(2) TO SECOND(6): the digits do not change the kind of type
    if (/^interval\b/i.test(name)) name = name.replace(/\(\d+\)/g, '');

    let args: string[] = [];
    const open = name.search(/[(<]/);
    if (open >= 0) {
        const close = Math.max(name.lastIndexOf(')'), name.lastIndexOf('>'));
        if (close > open) {
            args = splitArguments(name.slice(open + 1, close));
            name = `${name.slice(0, open)} ${name.slice(close + 1)}`;
        }
    }

    const words = name.toLowerCase().replace(/\s+/g, ' ').trim();
    const unsigned = /\bunsigned\b/.test(words);
    const base =
        words
            .replace(/\b(unsigned|signed|zerofill)\b/g, '')
            .replace(/\s+/g, ' ')
            .trim() || words; // ClickHouse has a plain SIGNED alias

    return { base, args, arrayDepth, unsigned };
};

const toNumber = (value: string | number | null | undefined) => {
    const parsed =
        typeof value === 'number' ? value : Number.parseInt(value ?? '', 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
};

export interface TypeAttributes {
    length?: string | null;
    precision?: number | null;
    scale?: number | null;
}

interface FactoryInput {
    args: string[];
    attributes: TypeAttributes;
    unsigned: boolean;
    source: DatabaseType;
}
type TypeFactory = (input: FactoryInput) => CanonicalType;

const integer =
    (bits: number, unsigned = false): TypeFactory =>
    (input) => ({
        kind: 'integer',
        bits,
        ...(unsigned || input.unsigned ? { unsigned: true } : {}),
    });

const decimalWith =
    (defaults: { precision?: number; scale?: number } = {}): TypeFactory =>
    ({ args, attributes }) => {
        const precision = toNumber(args[0]) ?? toNumber(attributes.precision);
        if (!precision) {
            return { kind: 'decimal', ...defaults };
        }
        const scale = toNumber(args[1]) ?? toNumber(attributes.scale) ?? 0;
        return { kind: 'decimal', precision, scale };
    };

const decimalDefaults: Partial<
    Record<DatabaseType, { precision: number; scale: number }>
> = {
    [DatabaseType.MYSQL]: { precision: 10, scale: 0 },
    [DatabaseType.MARIADB]: { precision: 10, scale: 0 },
    [DatabaseType.CLICKHOUSE]: { precision: 10, scale: 0 },
    [DatabaseType.SQL_SERVER]: { precision: 18, scale: 0 },
    [DatabaseType.SNOWFLAKE]: { precision: 38, scale: 0 },
    [DatabaseType.BIGQUERY]: { precision: 38, scale: 9 },
};

/**
 * NUMBER(p) and NUMBER(p, 0) with p <= 19 are integers; NUMBER(19) is the
 * usual Oracle and Snowflake spelling of a 64-bit key.
 */
const integerNumber: TypeFactory = (input) => {
    const type = decimalWith(decimalDefaults[input.source])(input);
    if (
        type.kind !== 'decimal' ||
        !type.precision ||
        type.scale ||
        type.precision > 19
    ) {
        return type;
    }
    const bits = type.precision <= 4 ? 16 : type.precision <= 9 ? 32 : 64;
    return { kind: 'integer', bits };
};

/** DECIMAL without arguments means something different per database. */
const decimal: TypeFactory = (input) =>
    decimalWith(decimalDefaults[input.source])(input);

const float =
    (bits: 32 | 64): TypeFactory =>
    () => ({ kind: 'float', bits });

/** What Snowflake lists for a VARCHAR and a BINARY without a length */
const SNOWFLAKE_MAX = [16777216, 8388608];

const readLength = ({ args, attributes, source }: FactoryInput) => {
    const raw = args[0] ?? attributes.length ?? undefined;
    if (raw === '-1' || raw?.toLowerCase() === 'max') {
        return 'max' as const;
    }
    const length = toNumber(raw?.replace(/\s*(char|byte)$/i, ''));
    const isMax =
        source === DatabaseType.SNOWFLAKE &&
        length !== undefined &&
        SNOWFLAKE_MAX.includes(length);
    return isMax ? ('max' as const) : length || undefined;
};

const varchar: TypeFactory = (input) => {
    const length = readLength(input);
    if (length === 'max') {
        return { kind: 'string', size: 'long' };
    }
    return length
        ? { kind: 'string', length }
        : { kind: 'string', missingLength: true, size: 'long' };
};

/** STRING, TEXT(n): leaving out the length is normal. */
const optionalLength: TypeFactory = (input) => {
    const length = readLength(input);
    return length && length !== 'max'
        ? { kind: 'string', length }
        : { kind: 'string', size: 'long' };
};

const char: TypeFactory = (input) => {
    const length = readLength(input);
    return {
        kind: 'string',
        fixed: true,
        length: length && length !== 'max' ? length : 1,
    };
};

const text =
    (size: TextSize): TypeFactory =>
    () => ({ kind: 'string', size });

const blob =
    (size: TextSize): TypeFactory =>
    () => ({ kind: 'binary', size });

const binary =
    (fixed: boolean): TypeFactory =>
    (input) => {
        const length = readLength(input);
        if (length === 'max' || (!length && !fixed)) {
            return { kind: 'binary', size: 'long' };
        }
        return { kind: 'binary', length: length ?? 1, ...(fixed && { fixed }) };
    };

const time =
    (tz = false): TypeFactory =>
    ({ args }) => {
        const precision = toNumber(args[0]);
        return {
            kind: 'time',
            ...(tz && { tz }),
            ...(precision !== undefined && { precision }),
        };
    };

const timestamp =
    (tz = false, defaultPrecision?: number): TypeFactory =>
    ({ args }) => {
        const explicit = toNumber(args[0]);
        const precision = explicit ?? defaultPrecision;
        return {
            kind: 'timestamp',
            ...(tz && { tz }),
            ...(precision !== undefined && { precision }),
            ...(explicit !== undefined && { explicit: true }),
        };
    };

const spatial =
    (shape: SpatialShape): TypeFactory =>
    () => ({ kind: 'spatial', shape });

const simple =
    (type: CanonicalType): TypeFactory =>
    () =>
        type;

const opaque =
    (name: string): TypeFactory =>
    () => ({ kind: 'opaque', name });

const bits =
    (varying: boolean): TypeFactory =>
    (input) => {
        const length = readLength(input);
        const known = length && length !== 'max' ? length : undefined;
        return {
            kind: 'bits',
            ...(known ? { length: known } : varying ? {} : { length: 1 }),
            ...(varying && { varying }),
        };
    };

const json = simple({ kind: 'json' });

/** The value of `'a'`, or of `'a' = 1` as ClickHouse numbers its members */
const memberOf = (arg: string, source: DatabaseType): string => {
    const [token] = tokenizeExpression(arg.trim(), source) ?? [];
    return token?.kind === 'string' ? token.value : arg.trim();
};

const inlineEnum: TypeFactory = ({ args, source }) => ({
    kind: 'enum',
    values: args.map((arg) => memberOf(arg, source)),
});

const commonTypes: Record<string, TypeFactory> = {
    tinyint: integer(8),
    smallint: integer(16),
    int2: integer(16),
    mediumint: integer(24),
    int: integer(32),
    integer: integer(32),
    int4: integer(32),
    bigint: integer(64),
    int8: integer(64),
    int64: integer(64),
    smallserial: integer(16),
    serial2: integer(16),
    serial: integer(32),
    serial4: integer(32),
    bigserial: integer(64),
    serial8: integer(64),

    decimal,
    dec: decimal,
    numeric: decimal,
    number: decimal,
    money: simple({ kind: 'decimal', precision: 19, scale: 4 }),
    smallmoney: simple({ kind: 'decimal', precision: 10, scale: 4 }),
    real: float(32),
    float4: float(32),
    float: float(64),
    float8: float(64),
    double: float(64),
    'double precision': float(64),

    boolean: simple({ kind: 'boolean' }),
    bool: simple({ kind: 'boolean' }),
    bit: bits(false),
    varbit: bits(true),
    'bit varying': bits(true),

    char,
    character: char,
    nchar: char,
    bpchar: char,
    varchar,
    'character varying': varchar,
    'char varying': varchar,
    nvarchar: varchar,
    string: optionalLength,
    text: text('long'),
    ntext: text('long'),
    tinytext: text('tiny'),
    mediumtext: text('medium'),
    longtext: text('long'),
    clob: text('long'),
    nclob: text('long'),
    citext: text('long'),
    name: simple({ kind: 'string', length: 63 }),

    binary: binary(true),
    varbinary: binary(false),
    'binary varying': binary(false),
    bytea: blob('long'),
    blob: blob('long'),
    tinyblob: blob('tiny'),
    mediumblob: blob('medium'),
    longblob: blob('long'),
    bytes: binary(false),

    date: simple({ kind: 'date' }),
    year: simple({ kind: 'year' }),
    time: time(),
    'time without time zone': time(),
    timetz: time(true),
    'time with time zone': time(true),
    timestamp: timestamp(),
    'timestamp without time zone': timestamp(),
    timestamptz: timestamp(true),
    'timestamp with time zone': timestamp(true),
    datetime: timestamp(),
    interval: simple({ kind: 'interval' }),

    json,
    jsonb: json,
    hstore: json,
    xml: simple({ kind: 'xml' }),
    uuid: simple({ kind: 'uuid' }),
    uniqueidentifier: simple({ kind: 'uuid' }),

    enum: inlineEnum,
    set: ({ args, source }) => ({
        kind: 'set',
        values: args.map((arg) => memberOf(arg, source)),
    }),

    inet: simple({ kind: 'network', variant: 'inet' }),
    cidr: simple({ kind: 'network', variant: 'cidr' }),
    macaddr: simple({ kind: 'network', variant: 'macaddr' }),
    macaddr8: simple({ kind: 'network', variant: 'macaddr' }),
    inet4: simple({ kind: 'network', variant: 'ipv4' }),
    inet6: simple({ kind: 'network', variant: 'ipv6' }),

    geometry: spatial('geometry'),
    geography: spatial('geography'),
    point: spatial('point'),
    line: spatial('linestring'),
    lseg: spatial('linestring'),
    path: spatial('linestring'),
    linestring: spatial('linestring'),
    polygon: spatial('polygon'),
    box: spatial('polygon'),
    circle: spatial('polygon'),
    multipoint: spatial('multipoint'),
    multilinestring: spatial('multilinestring'),
    multipolygon: spatial('multipolygon'),
    geometrycollection: spatial('geometrycollection'),

    vector: ({ args }) => {
        const length = toNumber(args[args.length - 1]);
        return { kind: 'vector', ...(length && { length }) };
    },

    oid: integer(32, true),
    array: simple({ kind: 'array', element: { kind: 'string', size: 'long' } }),
};

const mysqlTypes: Record<string, TypeFactory> = {
    tinyint: (input) =>
        input.args[0] === '1' && !input.unsigned
            ? { kind: 'boolean' }
            : integer(8)(input),
    real: float(64),
    float: float(32),
    text: text('normal'),
    blob: blob('normal'),
    datetime: timestamp(false, 0),
    timestamp: timestamp(false, 0),
};

const postgresTimestamps: Record<string, TypeFactory> = {
    timestamp: timestamp(false, 6),
    'timestamp without time zone': timestamp(false, 6),
    timestamptz: timestamp(true, 6),
    'timestamp with time zone': timestamp(true, 6),
};

const int64 = integer(64);

const dialectTypes: Partial<Record<DatabaseType, Record<string, TypeFactory>>> =
    {
        [DatabaseType.POSTGRESQL]: postgresTimestamps,
        [DatabaseType.COCKROACHDB]: {
            ...postgresTimestamps,
            // CockroachDB INT is 64 bits wide
            int: int64,
            integer: int64,
            string: optionalLength,
        },
        [DatabaseType.GENERIC]: { text: text('normal'), blob: blob('normal') },
        [DatabaseType.MYSQL]: mysqlTypes,
        [DatabaseType.MARIADB]: mysqlTypes,
        [DatabaseType.SQL_SERVER]: {
            tinyint: integer(8, true),
            bit: simple({ kind: 'boolean' }),
            float: ({ args }) => ({
                kind: 'float',
                bits: (toNumber(args[0]) ?? 53) <= 24 ? 32 : 64,
            }),
            image: blob('long'),
            datetime: timestamp(false, 3),
            smalldatetime: timestamp(false, 0),
            datetime2: timestamp(false, 7),
            datetimeoffset: timestamp(true, 7),
            timestamp: opaque('rowversion'),
            rowversion: opaque('rowversion'),
            hierarchyid: opaque('hierarchyid'),
            sql_variant: opaque('sql_variant'),
        },
        [DatabaseType.SQLITE]: {
            // SQLite integers are always up to 64 bits wide
            int: int64,
            integer: int64,
            real: float(64),
            null: opaque('null'),
        },
        [DatabaseType.ORACLE]: {
            number: integerNumber,
            varchar2: varchar,
            nvarchar2: varchar,
            long: text('long'),
            raw: binary(false),
            'long raw': blob('long'),
            bfile: opaque('bfile'),
            rowid: opaque('rowid'),
            urowid: opaque('urowid'),
            binary_float: float(32),
            binary_double: float(64),
            float: float(64),
            // Oracle DATE also stores the time of day
            date: timestamp(false, 0),
            timestamp: timestamp(false, 6),
            'timestamp with time zone': timestamp(true, 6),
            'timestamp with local time zone': timestamp(true, 6),
            'interval year to month': simple({ kind: 'interval' }),
            'interval day to second': simple({ kind: 'interval' }),
            xmltype: simple({ kind: 'xml' }),
            sdo_geometry: spatial('geometry'),
        },
        [DatabaseType.CLICKHOUSE]: {
            int8: integer(8),
            int16: integer(16),
            int32: integer(32),
            int128: integer(128),
            int256: integer(256),
            uint8: integer(8, true),
            uint16: integer(16, true),
            uint32: integer(32, true),
            uint64: integer(64, true),
            uint128: integer(128, true),
            uint256: integer(256, true),
            int1: integer(8),
            byte: integer(8),
            mediumint: integer(32),
            signed: int64,
            float32: float(32),
            float64: float(64),
            float: float(32),
            single: float(32),
            decimal32: ({ args }) => ({
                kind: 'decimal',
                precision: 9,
                scale: toNumber(args[0]) ?? 0,
            }),
            decimal64: ({ args }) => ({
                kind: 'decimal',
                precision: 18,
                scale: toNumber(args[0]) ?? 0,
            }),
            decimal128: ({ args }) => ({
                kind: 'decimal',
                precision: 38,
                scale: toNumber(args[0]) ?? 0,
            }),
            decimal256: ({ args }) => ({
                kind: 'decimal',
                precision: 76,
                scale: toNumber(args[0]) ?? 0,
            }),
            // Every SQL string alias is String; lengths are ignored
            char: optionalLength,
            varchar: optionalLength,
            'char varying': optionalLength,
            'character varying': optionalLength,
            'nchar varying': optionalLength,
            'national character varying': optionalLength,
            'national char varying': optionalLength,
            'national character': optionalLength,
            'national char': optionalLength,
            'char large object': text('long'),
            'character large object': text('long'),
            'nchar large object': text('long'),
            'national character large object': text('long'),
            'binary large object': blob('long'),
            fixedstring: char,
            date32: simple({ kind: 'date' }),
            datetime: timestamp(false, 0),
            datetime32: timestamp(false, 0),
            datetime64: timestamp(false, 3),
            object: json,
            map: json,
            tuple: json,
            nested: json,
            variant: json,
            dynamic: json,
            enum8: inlineEnum,
            enum16: inlineEnum,
            ipv4: simple({ kind: 'network', variant: 'ipv4' }),
            ipv6: simple({ kind: 'network', variant: 'ipv6' }),
            ring: spatial('polygon'),
            lowcardinality: text('long'),
            nothing: opaque('Nothing'),
            expression: opaque('Expression'),
            simpleaggregatefunction: opaque('SimpleAggregateFunction'),
            aggregatefunction: opaque('AggregateFunction'),
        },
        [DatabaseType.SNOWFLAKE]: {
            number: integerNumber,
            decimal: integerNumber,
            numeric: integerNumber,
            tinyint: int64,
            byteint: int64,
            smallint: int64,
            int: int64,
            integer: int64,
            bigint: int64,
            real: float(64),
            float4: float(64),
            varchar: optionalLength,
            text: optionalLength,
            binary: binary(false),
            timestamp_ntz: timestamp(false, 9),
            timestamp_ltz: timestamp(true, 9),
            timestamp_tz: timestamp(true, 9),
            timestamp: timestamp(false, 9),
            datetime: timestamp(false, 9),
            variant: json,
            object: json,
            array: json,
        },
        [DatabaseType.BIGQUERY]: {
            float64: float(64),
            bignumeric: decimalWith({ precision: 76, scale: 38 }),
            bigdecimal: decimalWith({ precision: 76, scale: 38 }),
            tinyint: int64,
            smallint: int64,
            int: int64,
            integer: int64,
            byteint: int64,
            // DATETIME has no zone, TIMESTAMP is a point in time
            datetime: timestamp(false, 6),
            timestamp: timestamp(true, 6),
            struct: json,
            record: json,
            range: opaque('range'),
        },
    };

/** Whether the name has a meaning in this dialect beyond the common ones */
export const isDialectTypeName = (
    name: string,
    dialect: DatabaseType
): boolean => name in (dialectTypes[dialect] ?? {});

const normalizeName = (name: string): string =>
    name.replace(/["`[\]]/g, '').toLowerCase();

export const findCustomType = (
    typeName: string,
    customTypes: readonly DBCustomType[],
    schema?: string | null
): DBCustomType | undefined => {
    const wanted = normalizeName(typeName.replace(/(\[\d*\])+$/, '').trim());
    const matches = customTypes.filter((type) => {
        const name = normalizeName(type.name);
        return (
            name === wanted ||
            (type.schema && `${normalizeName(type.schema)}.${name}` === wanted)
        );
    });
    return (
        matches.find((type) => (type.schema ?? '') === (schema ?? '')) ??
        matches[0]
    );
};

export const parseCanonicalType = (
    rawName: string,
    source: DatabaseType,
    attributes: TypeAttributes = {},
    customTypes: readonly DBCustomType[] = [],
    schema?: string | null
): CanonicalType => {
    const { base, args, arrayDepth, unsigned } = parseTypeName(rawName);

    if (arrayDepth > 0) {
        let type = parseCanonicalType(
            rawName.trim().replace(/(\s*\[\d*\])+$/, ''),
            source,
            attributes,
            customTypes,
            schema
        );
        for (let i = 0; i < arrayDepth; i++) {
            type = { kind: 'array', element: type };
        }
        return type;
    }

    const customType = findCustomType(rawName, customTypes, schema);
    if (customType?.kind === DBCustomTypeKind.enum) {
        return {
            kind: 'enum',
            values: customType.values ?? [],
            type: customType,
        };
    }
    if (customType?.kind === DBCustomTypeKind.composite) {
        return { kind: 'composite', type: customType };
    }

    // Wrappers: Nullable(T), LowCardinality(T), Array(T), ARRAY<T>
    if (args.length === 1) {
        if (base === 'nullable' || base === 'lowcardinality') {
            return parseCanonicalType(args[0], source, {}, customTypes, schema);
        }
        if (base === 'array') {
            return {
                kind: 'array',
                element: parseCanonicalType(
                    args[0],
                    source,
                    {},
                    customTypes,
                    schema
                ),
            };
        }
    }

    const factory = dialectTypes[source]?.[base] ?? commonTypes[base];
    if (factory) {
        return factory({ args, attributes, unsigned, source });
    }

    // A type picked for another dialect before the diagram was switched
    const borrowed = Object.values(dialectTypes).find((types) => types[base]);
    return borrowed
        ? borrowed[base]({ args, attributes, unsigned, source })
        : { kind: 'opaque', name: rawName.trim() };
};

export const fieldToCanonicalType = (
    field: DBField,
    source: DatabaseType,
    customTypes: readonly DBCustomType[],
    schema?: string | null
): CanonicalType => {
    const type = parseCanonicalType(
        field.type.name,
        source,
        {
            length: field.characterMaximumLength,
            precision: field.precision,
            scale: field.scale,
        },
        customTypes,
        schema
    );
    return field.isArray && type.kind !== 'array'
        ? { kind: 'array', element: type }
        : type;
};

export const isSerialTypeName = (name: string): boolean =>
    /^(small|big)?serial[248]?$/i.test(name.trim());

/** ClickHouse keeps nullability inside the type name. */
export const isNullableTypeName = (name: string): boolean =>
    /^(lowcardinality\s*\(\s*)?nullable\s*\(/i.test(name.trim());
