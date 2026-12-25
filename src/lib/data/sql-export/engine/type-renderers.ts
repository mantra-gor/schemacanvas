import { DatabaseType } from '@/lib/domain/database-type';
import type { DBCustomType } from '@/lib/domain/db-custom-type';
import {
    parseCanonicalType,
    type CanonicalType,
    type SpatialShape,
    type TextSize,
} from './canonical-types';
import { dialectLabels } from './dialects';
import { quoteLiteral } from './identifiers';

export interface TypeContext {
    target: DatabaseType;
    /** The column is part of a primary key, unique key, foreign key or index. */
    key: boolean;
    /** Quoted name of a CREATE TYPE for enums and composites, when emitted. */
    namedType?: (type: DBCustomType) => string | undefined;
    /** Dialect the composite field types are written in. */
    source?: DatabaseType;
}

export interface RenderedType {
    sql: string;
    /** Plain-language note about what the target cannot express. */
    loss?: string;
    /** Extra CHECK that restores a rule the type itself cannot hold. */
    check?: (column: string) => string;
    /** May take part in a primary key, unique constraint or foreign key. */
    keyable: boolean;
}

const ok = (sql: string, extra: Partial<RenderedType> = {}): RenderedType => ({
    sql,
    keyable: true,
    ...extra,
});

const lossy = (
    sql: string,
    loss: string,
    extra: Partial<RenderedType> = {}
): RenderedType => ok(sql, { loss, ...extra });

const describe = (type: CanonicalType): string => {
    switch (type.kind) {
        case 'integer':
            return `${type.unsigned ? 'unsigned ' : ''}${type.bits}-bit integer`;
        case 'string':
            return 'text';
        case 'timestamp':
            return type.tz ? 'timestamp with time zone' : 'timestamp';
        case 'time':
            return type.tz ? 'time with time zone' : 'time';
        case 'network':
            return type.variant;
        case 'spatial':
            return type.shape;
        case 'opaque':
            return type.name;
        default:
            return type.kind;
    }
};

const noNative = (type: CanonicalType, target: DatabaseType, as: string) =>
    `${dialectLabels[target]} has no ${describe(type)} type; stored as ${as}`;

const nonNegative = (column: string) => `${column} >= 0`;

const inList = (target: DatabaseType, values: string[]) => (column: string) =>
    `${column} IN (${values.map((value) => quoteLiteral(target, value)).join(', ')})`;

const enumLength = (values: string[]) =>
    Math.max(1, ...values.map((value) => Array.from(value).length));

/** Smallest standard integer that holds the range, with headroom for unsigned. */
const integerWidth = (type: { bits: number; unsigned?: boolean }) =>
    type.unsigned ? type.bits * 2 : type.bits;

const digitsFor = (bits: number) =>
    bits <= 8 ? 3 : bits <= 16 ? 5 : bits <= 32 ? 10 : bits <= 64 ? 19 : 39;
const unsignedDigitsFor = (bits: number) =>
    bits <= 8 ? 3 : bits <= 16 ? 5 : bits <= 32 ? 10 : bits <= 64 ? 20 : 39;
const integerDigits = (type: { bits: number; unsigned?: boolean }) =>
    type.bits > 128
        ? 78
        : (type.unsigned ? unsignedDigitsFor : digitsFor)(type.bits);

/**
 * Suffix for a fractional-seconds precision. Only written when the target
 * default would drop digits or the user asked for a specific precision.
 */
const fraction = (
    type: { precision?: number; explicit?: boolean },
    targetDefault: number,
    targetMax: number
): { suffix: string; loss?: string } => {
    if (type.precision === undefined) {
        return { suffix: '' };
    }
    const precision = Math.min(type.precision, targetMax);
    const loss =
        type.precision > targetMax
            ? `fractional seconds are limited to ${targetMax} digits`
            : undefined;
    const needed =
        precision > targetDefault ||
        (type.explicit && precision !== targetDefault);
    return { suffix: needed ? `(${precision})` : '', loss };
};

const joinLoss = (...losses: (string | undefined)[]) =>
    losses.filter(Boolean).join('; ') || undefined;

type Renderer = (type: CanonicalType, ctx: TypeContext) => RenderedType;

const renderElementOrFail = (
    renderer: Renderer,
    element: CanonicalType,
    ctx: TypeContext
) => renderer(element, { ...ctx, key: false });

// PostgreSQL and CockroachDB

const renderPostgres: Renderer = (type, ctx) => {
    const { target } = ctx;
    const cockroach = target === DatabaseType.COCKROACHDB;
    switch (type.kind) {
        case 'integer': {
            const width = integerWidth(type);
            const check = type.unsigned ? { check: nonNegative } : {};
            if (width <= 16) return ok('smallint', check);
            if (width <= 32) return ok(cockroach ? 'int4' : 'integer', check);
            if (width <= 64) return ok('bigint', check);
            return ok(`numeric(${integerDigits(type)}, 0)`, check);
        }
        case 'decimal':
            return ok(
                type.precision
                    ? `numeric(${type.precision}, ${type.scale ?? 0})`
                    : 'numeric'
            );
        case 'float':
            return ok(type.bits === 32 ? 'real' : 'double precision');
        case 'boolean':
            return ok('boolean');
        case 'bits':
            return ok(
                type.varying
                    ? type.length
                        ? `varbit(${type.length})`
                        : 'varbit'
                    : `bit(${type.length ?? 1})`
            );
        case 'string':
            // PostgreSQL allows no more than this
            if (type.length && type.length <= 10485760) {
                return ok(`${type.fixed ? 'char' : 'varchar'}(${type.length})`);
            }
            return ok('text');
        case 'binary':
            return ok('bytea', {
                ...(type.length && {
                    check: (column: string) =>
                        `octet_length(${column}) <= ${type.length}`,
                }),
            });
        case 'date':
            return ok('date');
        case 'year':
            return lossy('smallint', noNative(type, target, 'smallint'));
        case 'time': {
            const { suffix, loss } = fraction(type, 6, 6);
            return ok(`${type.tz ? 'timetz' : 'time'}${suffix}`, { loss });
        }
        case 'timestamp': {
            const { suffix, loss } = fraction(type, 6, 6);
            return ok(`${type.tz ? 'timestamptz' : 'timestamp'}${suffix}`, {
                loss,
            });
        }
        case 'interval':
            return ok('interval');
        case 'json':
            return ok('jsonb');
        case 'xml':
            return cockroach
                ? lossy('text', noNative(type, target, 'text'))
                : ok('xml', { keyable: false });
        case 'uuid':
            return ok('uuid');
        case 'enum': {
            const named = type.type && ctx.namedType?.(type.type);
            if (named) return ok(named);
            return type.values.length > 0
                ? ok('text', { check: inList(target, type.values) })
                : lossy('text', 'enum values are unknown; stored as text');
        }
        case 'set':
            return type.values.length > 0
                ? ok('text[]', {
                      check: (column) =>
                          `${column} <@ ARRAY[${type.values.map((value) => quoteLiteral(target, value)).join(', ')}]::text[]`,
                  })
                : lossy('text[]', 'set values are unknown; stored as text[]');
        case 'composite': {
            const named = ctx.namedType?.(type.type);
            return named
                ? ok(named)
                : lossy('jsonb', noNative(type, target, 'jsonb'));
        }
        case 'network':
            if (!cockroach) {
                return ok(
                    type.variant === 'ipv4' || type.variant === 'ipv6'
                        ? 'inet'
                        : type.variant
                );
            }
            if (type.variant === 'macaddr') {
                return lossy(
                    'varchar(23)',
                    noNative(type, target, 'varchar(23)')
                );
            }
            return type.variant === 'cidr'
                ? lossy('inet', noNative(type, target, 'inet'))
                : ok('inet');
        case 'spatial':
            if (cockroach) {
                if (type.shape === 'geography') return ok('geography');
                return ok(
                    type.shape === 'geometry'
                        ? 'geometry'
                        : `geometry(${type.shape})`
                );
            }
            if (
                type.shape === 'point' ||
                type.shape === 'polygon' ||
                type.shape === 'linestring'
            ) {
                const native = {
                    point: 'point',
                    polygon: 'polygon',
                    linestring: 'path',
                }[type.shape];
                return ok(native, { keyable: false });
            }
            return lossy(
                'text',
                `${dialectLabels[target]} needs the PostGIS extension for ${type.shape}; stored as text (WKT)`
            );
        case 'vector':
            return lossy('real[]', noNative(type, target, 'real[]'));
        case 'array': {
            if (cockroach && type.element.kind === 'array') {
                return lossy(
                    'jsonb',
                    'CockroachDB has no nested arrays; stored as jsonb'
                );
            }
            const element = renderElementOrFail(
                renderPostgres,
                type.element,
                ctx
            );
            if (element.sql.endsWith('[]') && cockroach) {
                return lossy(
                    'jsonb',
                    'CockroachDB has no nested arrays; stored as jsonb'
                );
            }
            if (element.sql === 'jsonb' && cockroach) {
                return lossy(
                    'jsonb',
                    'CockroachDB has no arrays of JSON; stored as jsonb'
                );
            }
            return ok(`${element.sql}[]`, { loss: element.loss });
        }
        case 'opaque':
            return lossy('text', noNative(type, target, 'text'));
    }
};

// MySQL and MariaDB

const mysqlText: Record<TextSize, string> = {
    tiny: 'TINYTEXT',
    normal: 'TEXT',
    medium: 'MEDIUMTEXT',
    long: 'LONGTEXT',
};
const mysqlBlob: Record<TextSize, string> = {
    tiny: 'TINYBLOB',
    normal: 'BLOB',
    medium: 'MEDIUMBLOB',
    long: 'LONGBLOB',
};

const renderMySQL: Renderer = (type, ctx) => {
    const { target, key } = ctx;
    const mariadb = target === DatabaseType.MARIADB;
    switch (type.kind) {
        case 'integer': {
            const unsigned = type.unsigned ? ' UNSIGNED' : '';
            const name =
                type.bits <= 8
                    ? 'TINYINT'
                    : type.bits <= 16
                      ? 'SMALLINT'
                      : type.bits <= 24
                        ? 'MEDIUMINT'
                        : type.bits <= 32
                          ? 'INT'
                          : type.bits <= 64
                            ? 'BIGINT'
                            : undefined;
            if (name) return ok(`${name}${unsigned}`);
            const digits = Math.min(integerDigits(type), 65);
            return ok(`DECIMAL(${digits}, 0)${unsigned}`, {
                loss:
                    integerDigits(type) > 65
                        ? `values are limited to 65 digits`
                        : undefined,
            });
        }
        case 'decimal': {
            if (!type.precision) {
                return lossy(
                    'DECIMAL(38, 10)',
                    `${dialectLabels[target]} needs a precision for DECIMAL; DECIMAL(38, 10) assumed`
                );
            }
            const precision = Math.min(type.precision, 65);
            const scale = Math.min(type.scale ?? 0, 30, precision);
            const loss =
                precision !== type.precision || scale !== (type.scale ?? 0)
                    ? `precision and scale are limited to DECIMAL(65, 30)`
                    : undefined;
            return ok(`DECIMAL(${precision}, ${scale})`, { loss });
        }
        case 'float':
            return ok(type.bits === 32 ? 'FLOAT' : 'DOUBLE');
        case 'boolean':
            return ok('TINYINT(1)');
        case 'bits': {
            const length = type.length ?? 64;
            if (length <= 64) {
                return ok(`BIT(${length})`, {
                    loss: type.length
                        ? undefined
                        : 'bit strings without a length are limited to BIT(64)',
                });
            }
            return lossy(
                `VARBINARY(${Math.ceil(length / 8)})`,
                noNative(type, target, 'VARBINARY')
            );
        }
        case 'string': {
            if (type.length && type.fixed && type.length <= 255) {
                return ok(`CHAR(${type.length})`);
            }
            if (type.length && type.length <= (key ? 768 : 16383)) {
                return ok(`VARCHAR(${type.length})`);
            }
            if (key) {
                const size = type.length ? 768 : 255;
                return lossy(
                    `VARCHAR(${size})`,
                    `${dialectLabels[target]} cannot use long text in a key; shortened to VARCHAR(${size})`
                );
            }
            if (type.length) {
                return ok(type.length <= 16777215 ? 'MEDIUMTEXT' : 'LONGTEXT');
            }
            return ok(mysqlText[type.size ?? 'long']);
        }
        case 'binary': {
            if (type.length && type.fixed && type.length <= 255) {
                return ok(`BINARY(${type.length})`);
            }
            if (type.length && type.length <= (key ? 3072 : 65535)) {
                return ok(`VARBINARY(${type.length})`);
            }
            if (key) {
                return lossy(
                    'VARBINARY(255)',
                    `${dialectLabels[target]} cannot use a BLOB in a key; shortened to VARBINARY(255)`
                );
            }
            return ok(mysqlBlob[type.length ? 'long' : (type.size ?? 'long')]);
        }
        case 'date':
            return ok('DATE');
        case 'year':
            return ok('YEAR');
        case 'time': {
            const { suffix, loss } = fraction(type, 0, 6);
            return ok(`TIME${suffix}`, {
                loss: joinLoss(
                    loss,
                    type.tz ? 'the time zone is not stored' : undefined
                ),
            });
        }
        case 'timestamp': {
            const { suffix, loss } = fraction(type, 0, 6);
            return ok(`DATETIME${suffix}`, {
                loss: joinLoss(
                    loss,
                    type.tz
                        ? `${dialectLabels[target]} DATETIME does not store a time zone`
                        : undefined
                ),
            });
        }
        case 'interval':
            return lossy(
                'VARCHAR(255)',
                noNative(type, target, 'VARCHAR(255)')
            );
        case 'json':
            return ok('JSON', { keyable: false });
        case 'xml':
            return lossy('LONGTEXT', noNative(type, target, 'LONGTEXT'), {
                keyable: false,
            });
        case 'uuid':
            return mariadb
                ? ok('UUID')
                : lossy('CHAR(36)', noNative(type, target, 'CHAR(36)'));
        case 'enum':
        case 'set': {
            const keyword = type.kind === 'enum' ? 'ENUM' : 'SET';
            if (type.values.length === 0) {
                return lossy(
                    'VARCHAR(255)',
                    `${type.kind} values are unknown; stored as VARCHAR(255)`
                );
            }
            return ok(
                `${keyword}(${type.values.map((value) => quoteLiteral(target, value)).join(', ')})`
            );
        }
        case 'composite':
            return lossy('JSON', noNative(type, target, 'JSON'), {
                keyable: false,
            });
        case 'network':
            if (mariadb && type.variant === 'ipv4') return ok('INET4');
            if (mariadb && type.variant === 'ipv6') return ok('INET6');
            {
                const size = {
                    inet: 45,
                    ipv4: 15,
                    ipv6: 45,
                    cidr: 43,
                    macaddr: 23,
                }[type.variant];
                return lossy(
                    `VARCHAR(${size})`,
                    noNative(type, target, `VARCHAR(${size})`)
                );
            }
        case 'spatial':
            if (type.shape === 'geography') {
                return lossy(
                    'GEOMETRY',
                    noNative(type, target, 'GEOMETRY (planar)'),
                    { keyable: false }
                );
            }
            return ok(type.shape.toUpperCase(), { keyable: false });
        case 'vector':
            return lossy('JSON', noNative(type, target, 'JSON'), {
                keyable: false,
            });
        case 'array':
            return lossy(
                'JSON',
                `${dialectLabels[target]} has no array types; stored as JSON`,
                { keyable: false }
            );
        case 'opaque':
            return key
                ? lossy('VARCHAR(255)', noNative(type, target, 'VARCHAR(255)'))
                : lossy('LONGTEXT', noNative(type, target, 'LONGTEXT'));
    }
};

// SQL Server

const renderSQLServer: Renderer = (type, ctx) => {
    const { target, key } = ctx;
    switch (type.kind) {
        case 'integer': {
            if (type.bits <= 8 && type.unsigned) return ok('TINYINT');
            const width = integerWidth(type);
            const check = type.unsigned ? { check: nonNegative } : {};
            if (width <= 16) return ok('SMALLINT', check);
            if (width <= 32) return ok('INT', check);
            if (width <= 64) return ok('BIGINT', check);
            const digits = integerDigits(type);
            return ok(`DECIMAL(${Math.min(digits, 38)}, 0)`, {
                ...check,
                loss:
                    digits > 38 ? 'values are limited to 38 digits' : undefined,
            });
        }
        case 'decimal': {
            if (!type.precision) {
                return lossy(
                    'DECIMAL(38, 10)',
                    'SQL Server needs a precision for DECIMAL; DECIMAL(38, 10) assumed'
                );
            }
            const precision = Math.min(type.precision, 38);
            const scale = Math.min(type.scale ?? 0, precision);
            return ok(`DECIMAL(${precision}, ${scale})`, {
                loss:
                    precision !== type.precision || scale !== (type.scale ?? 0)
                        ? 'precision is limited to 38 digits'
                        : undefined,
            });
        }
        case 'float':
            return ok(type.bits === 32 ? 'REAL' : 'FLOAT');
        case 'boolean':
            return ok('BIT');
        case 'bits':
            if ((type.length ?? 0) === 1) return ok('BIT');
            return lossy(
                type.length
                    ? `VARBINARY(${Math.ceil(type.length / 8)})`
                    : 'VARBINARY(MAX)',
                noNative(type, target, 'VARBINARY')
            );
        case 'string': {
            if (type.length && type.length <= 4000) {
                return ok(
                    `${type.fixed ? 'NCHAR' : 'NVARCHAR'}(${type.length})`
                );
            }
            if (key) {
                return lossy(
                    'NVARCHAR(450)',
                    'SQL Server cannot use NVARCHAR(MAX) in a key; shortened to NVARCHAR(450)'
                );
            }
            return ok('NVARCHAR(MAX)', { keyable: false });
        }
        case 'binary': {
            if (type.length && type.length <= 8000) {
                return ok(
                    `${type.fixed ? 'BINARY' : 'VARBINARY'}(${type.length})`
                );
            }
            if (key) {
                return lossy(
                    'VARBINARY(900)',
                    'SQL Server cannot use VARBINARY(MAX) in a key; shortened to VARBINARY(900)'
                );
            }
            return ok('VARBINARY(MAX)', { keyable: false });
        }
        case 'date':
            return ok('DATE');
        case 'year':
            return lossy('SMALLINT', noNative(type, target, 'SMALLINT'));
        case 'time': {
            const { suffix, loss } = fraction(type, 7, 7);
            return ok(`TIME${suffix}`, {
                loss: joinLoss(
                    loss,
                    type.tz ? 'the time zone is not stored' : undefined
                ),
            });
        }
        case 'timestamp': {
            const { suffix, loss } = fraction(type, 7, 7);
            return ok(`${type.tz ? 'DATETIMEOFFSET' : 'DATETIME2'}${suffix}`, {
                loss,
            });
        }
        case 'interval':
            return lossy(
                'NVARCHAR(100)',
                noNative(type, target, 'NVARCHAR(100)')
            );
        case 'json':
            return key
                ? lossy(
                      'NVARCHAR(450)',
                      'JSON in a key is stored as NVARCHAR(450)',
                      { check: (column) => `ISJSON(${column}) = 1` }
                  )
                : lossy(
                      'NVARCHAR(MAX)',
                      'SQL Server stores JSON as NVARCHAR(MAX) with an ISJSON check',
                      {
                          check: (column) => `ISJSON(${column}) = 1`,
                          keyable: false,
                      }
                  );
        case 'xml':
            return ok('XML', { keyable: false });
        case 'uuid':
            return ok('UNIQUEIDENTIFIER');
        case 'enum':
            return ok(`NVARCHAR(${Math.max(50, enumLength(type.values))})`, {
                ...(type.values.length > 0 && {
                    check: inList(target, type.values),
                }),
                loss:
                    type.values.length === 0
                        ? 'enum values are unknown; stored as text'
                        : undefined,
            });
        case 'set':
        case 'composite':
        case 'vector':
            return lossy(
                key ? 'NVARCHAR(450)' : 'NVARCHAR(MAX)',
                noNative(type, target, 'NVARCHAR'),
                { keyable: key }
            );
        case 'network':
            return lossy(
                'NVARCHAR(45)',
                noNative(type, target, 'NVARCHAR(45)')
            );
        case 'spatial':
            return ok(type.shape === 'geography' ? 'GEOGRAPHY' : 'GEOMETRY', {
                keyable: false,
            });
        case 'array':
            return lossy(
                key ? 'NVARCHAR(450)' : 'NVARCHAR(MAX)',
                'SQL Server has no array types; stored as JSON text',
                { keyable: key }
            );
        case 'opaque':
            return lossy(
                key ? 'NVARCHAR(450)' : 'NVARCHAR(MAX)',
                noNative(type, target, 'NVARCHAR'),
                { keyable: key }
            );
    }
};

// Oracle

const renderOracle: Renderer = (type, ctx) => {
    const { target, key } = ctx;
    const clob = (as: string): RenderedType =>
        key
            ? lossy(
                  'VARCHAR2(1000 CHAR)',
                  noNative(type, target, 'VARCHAR2(1000 CHAR)')
              )
            : lossy('CLOB', noNative(type, target, as), { keyable: false });
    switch (type.kind) {
        case 'integer': {
            const digits = integerDigits(type);
            return ok(`NUMBER(${Math.min(digits, 38)})`, {
                ...(type.unsigned && { check: nonNegative }),
                loss:
                    digits > 38 ? 'values are limited to 38 digits' : undefined,
            });
        }
        case 'decimal':
            if (!type.precision) return ok('NUMBER');
            return ok(
                `NUMBER(${Math.min(type.precision, 38)}, ${type.scale ?? 0})`,
                {
                    loss:
                        type.precision > 38
                            ? 'precision is limited to 38 digits'
                            : undefined,
                }
            );
        case 'float':
            return ok(type.bits === 32 ? 'BINARY_FLOAT' : 'BINARY_DOUBLE');
        case 'boolean':
            return lossy(
                'NUMBER(1)',
                'Oracle before 23ai has no BOOLEAN; stored as NUMBER(1) with a 0/1 check',
                { check: (column) => `${column} IN (0, 1)` }
            );
        case 'bits':
            if ((type.length ?? 0) === 1) {
                return ok('NUMBER(1)', {
                    check: (column) => `${column} IN (0, 1)`,
                });
            }
            return lossy(
                `RAW(${Math.min(Math.ceil((type.length ?? 64) / 8), 2000)})`,
                noNative(type, target, 'RAW')
            );
        case 'string':
            if (type.fixed && type.length && type.length <= 2000) {
                return ok(`CHAR(${type.length} CHAR)`);
            }
            if (type.length && type.length <= (key ? 1000 : 4000)) {
                return ok(`VARCHAR2(${type.length} CHAR)`);
            }
            if (key) {
                return lossy(
                    'VARCHAR2(1000 CHAR)',
                    'Oracle cannot use CLOB or long text in a key; shortened to VARCHAR2(1000 CHAR)'
                );
            }
            return ok('CLOB', { keyable: false });
        case 'binary':
            if (type.length && type.length <= 2000) {
                return ok(`RAW(${type.length})`);
            }
            if (key) {
                return lossy(
                    'RAW(2000)',
                    'Oracle cannot use a BLOB in a key; shortened to RAW(2000)'
                );
            }
            return ok('BLOB', { keyable: false });
        case 'date':
            return ok('DATE');
        case 'year':
            return lossy('NUMBER(4)', noNative(type, target, 'NUMBER(4)'));
        case 'time':
            return lossy(
                'INTERVAL DAY(0) TO SECOND',
                noNative(type, target, 'INTERVAL DAY(0) TO SECOND')
            );
        case 'timestamp': {
            const { suffix, loss } = fraction(type, 6, 9);
            if (type.tz && key) {
                return lossy(
                    `TIMESTAMP${suffix} WITH LOCAL TIME ZONE`,
                    'Oracle keys cannot use TIMESTAMP WITH TIME ZONE; stored WITH LOCAL TIME ZONE'
                );
            }
            return ok(`TIMESTAMP${suffix}${type.tz ? ' WITH TIME ZONE' : ''}`, {
                loss,
                keyable: !type.tz,
            });
        }
        case 'interval':
            return lossy(
                'INTERVAL DAY(9) TO SECOND',
                'Oracle intervals cannot mix months and days; stored as INTERVAL DAY TO SECOND'
            );
        case 'json':
            return key
                ? lossy(
                      'VARCHAR2(1000 CHAR)',
                      'JSON in a key is stored as VARCHAR2',
                      {
                          check: (column) => `${column} IS JSON`,
                      }
                  )
                : lossy('CLOB', 'stored as CLOB with an IS JSON check', {
                      check: (column) => `${column} IS JSON`,
                      keyable: false,
                  });
        case 'xml':
            return ok('XMLTYPE', { keyable: false });
        case 'uuid':
            return lossy('RAW(16)', noNative(type, target, 'RAW(16)'));
        case 'enum':
            return ok(
                `VARCHAR2(${Math.max(50, enumLength(type.values))} CHAR)`,
                {
                    ...(type.values.length > 0 && {
                        check: inList(target, type.values),
                    }),
                    loss:
                        type.values.length === 0
                            ? 'enum values are unknown; stored as text'
                            : undefined,
                }
            );
        case 'network':
            return lossy(
                'VARCHAR2(45 CHAR)',
                noNative(type, target, 'VARCHAR2(45 CHAR)')
            );
        case 'spatial':
            return ok('SDO_GEOMETRY', { keyable: false });
        case 'array':
            return {
                ...clob('JSON in a CLOB'),
                loss: 'Oracle has no array column type; stored as JSON in a CLOB',
                check: key ? undefined : (column) => `${column} IS JSON`,
            };
        case 'set':
        case 'composite':
        case 'vector':
            return clob('CLOB');
        case 'opaque':
            return clob('CLOB');
    }
};

// SQLite

const renderSQLite: Renderer = (type, ctx) => {
    const { target } = ctx;
    const textual = (as = 'TEXT') => lossy(as, noNative(type, target, as));
    switch (type.kind) {
        case 'integer':
            if (type.bits > 64 || (type.bits === 64 && type.unsigned)) {
                return lossy(
                    'NUMERIC',
                    'SQLite integers are limited to 64 bits; stored as NUMERIC'
                );
            }
            return ok('INTEGER', type.unsigned ? { check: nonNegative } : {});
        case 'decimal':
            return lossy(
                type.precision
                    ? `DECIMAL(${type.precision}, ${type.scale ?? 0})`
                    : 'NUMERIC',
                'SQLite does not enforce decimal precision and may store decimals as floating point'
            );
        case 'float':
            return ok('REAL');
        case 'boolean':
            return ok('BOOLEAN');
        case 'bits':
            return textual('INTEGER');
        case 'string':
            if (!type.length) return ok('TEXT');
            return ok(`${type.fixed ? 'CHAR' : 'VARCHAR'}(${type.length})`, {
                loss: 'SQLite does not enforce text lengths',
            });
        case 'binary':
            return ok('BLOB');
        case 'date':
            return ok('DATE');
        case 'year':
            return textual('INTEGER');
        case 'time':
            return ok('TIME', {
                loss: type.tz ? 'the time zone is not stored' : undefined,
            });
        case 'timestamp':
            return ok('DATETIME', {
                loss: type.tz
                    ? 'SQLite DATETIME does not store a time zone'
                    : undefined,
            });
        case 'json':
            return ok('JSON');
        case 'enum':
            return ok('TEXT', {
                ...(type.values.length > 0 && {
                    check: inList(target, type.values),
                }),
            });
        case 'uuid':
        case 'interval':
        case 'xml':
        case 'set':
        case 'network':
        case 'vector':
        case 'opaque':
            return textual();
        case 'composite':
        case 'array':
            return lossy('JSON', noNative(type, target, 'JSON text'));
        case 'spatial':
            return textual('BLOB');
    }
};

// ClickHouse

const clickhouseSpatial: Partial<Record<SpatialShape, string>> = {
    point: 'Point',
    linestring: 'LineString',
    multilinestring: 'MultiLineString',
    polygon: 'Polygon',
    multipolygon: 'MultiPolygon',
};

const renderClickHouse: Renderer = (type, ctx) => {
    const { target } = ctx;
    const string = (as = 'String') => lossy(as, noNative(type, target, as));
    switch (type.kind) {
        case 'integer': {
            const bits =
                [8, 16, 32, 64, 128, 256].find((b) => b >= type.bits) ?? 256;
            return ok(`${type.unsigned ? 'UInt' : 'Int'}${bits}`);
        }
        case 'decimal':
            if (!type.precision) {
                return lossy(
                    'Decimal(38, 10)',
                    'ClickHouse needs a precision for Decimal; Decimal(38, 10) assumed'
                );
            }
            return ok(
                `Decimal(${Math.min(type.precision, 76)}, ${Math.min(type.scale ?? 0, type.precision)})`
            );
        case 'float':
            return ok(type.bits === 32 ? 'Float32' : 'Float64');
        case 'boolean':
            return ok('Bool');
        case 'bits':
            return string((type.length ?? 64) <= 64 ? 'UInt64' : 'String');
        case 'string':
            return ok('String', {
                loss: type.length
                    ? 'ClickHouse does not enforce text lengths'
                    : undefined,
            });
        case 'binary':
            return ok('String', {
                loss: type.length
                    ? 'ClickHouse does not enforce binary lengths'
                    : undefined,
            });
        case 'date':
            return ok('Date32');
        case 'year':
            return string('UInt16');
        case 'time':
            return string();
        case 'timestamp': {
            const precision = Math.min(type.precision ?? 3, 9);
            const zone = type.tz ? `, 'UTC'` : '';
            if (precision === 0) {
                return ok(type.tz ? `DateTime('UTC')` : 'DateTime');
            }
            return ok(`DateTime64(${precision}${zone})`, {
                loss:
                    (type.precision ?? 0) > 9
                        ? 'fractional seconds are limited to 9 digits'
                        : undefined,
            });
        }
        case 'interval':
        case 'xml':
        case 'composite':
        case 'opaque':
            return string();
        case 'json':
            return string();
        case 'uuid':
            return ok('UUID');
        case 'enum': {
            if (type.values.length === 0) {
                return lossy(
                    'String',
                    'enum values are unknown; stored as String'
                );
            }
            const width = type.values.length <= 127 ? 8 : 16;
            return ok(
                `Enum${width}(${type.values.map((value, i) => `${quoteLiteral(target, value)} = ${i + 1}`).join(', ')})`
            );
        }
        case 'set':
            return lossy(
                'Array(String)',
                noNative(type, target, 'Array(String)')
            );
        case 'network':
            if (type.variant === 'ipv4') return ok('IPv4');
            if (type.variant === 'ipv6') return ok('IPv6');
            return string();
        case 'spatial': {
            const native = clickhouseSpatial[type.shape];
            return native ? ok(native) : string();
        }
        case 'vector':
            return ok('Array(Float32)');
        case 'array': {
            const element = renderElementOrFail(
                renderClickHouse,
                type.element,
                ctx
            );
            return ok(`Array(${element.sql})`, { loss: element.loss });
        }
    }
};

// Snowflake

const renderSnowflake: Renderer = (type, ctx) => {
    const { target } = ctx;
    const varchar = (as = 'VARCHAR') => lossy(as, noNative(type, target, as));
    switch (type.kind) {
        case 'integer': {
            const digits = integerDigits(type);
            return ok(`NUMBER(${Math.min(digits, 38)}, 0)`, {
                ...(type.unsigned && { check: nonNegative }),
                loss:
                    digits > 38 ? 'values are limited to 38 digits' : undefined,
            });
        }
        case 'decimal':
            if (!type.precision) {
                return lossy(
                    'NUMBER(38, 10)',
                    'Snowflake NUMBER without precision holds integers only; NUMBER(38, 10) assumed'
                );
            }
            return ok(
                `NUMBER(${Math.min(type.precision, 38)}, ${Math.min(type.scale ?? 0, 37)})`,
                {
                    loss:
                        type.precision > 38
                            ? 'precision is limited to 38 digits'
                            : undefined,
                }
            );
        case 'float':
            return ok('FLOAT');
        case 'boolean':
            return ok('BOOLEAN');
        case 'bits':
            return varchar('BINARY');
        case 'string':
            if (!type.length) return ok('VARCHAR');
            return ok(
                `${type.fixed ? 'CHAR' : 'VARCHAR'}(${Math.min(type.length, 16777216)})`
            );
        case 'binary':
            return ok(
                type.length
                    ? `BINARY(${Math.min(type.length, 8388608)})`
                    : 'BINARY'
            );
        case 'date':
            return ok('DATE');
        case 'year':
            return varchar('NUMBER(4, 0)');
        case 'time': {
            const { suffix, loss } = fraction(type, 9, 9);
            return ok(`TIME${suffix}`, {
                loss: joinLoss(
                    loss,
                    type.tz ? 'the time zone is not stored' : undefined
                ),
            });
        }
        case 'timestamp': {
            const { suffix, loss } = fraction(type, 9, 9);
            return ok(
                `${type.tz ? 'TIMESTAMP_TZ' : 'TIMESTAMP_NTZ'}${suffix}`,
                { loss }
            );
        }
        case 'json':
            return ok('VARIANT', { keyable: false });
        case 'uuid':
            return varchar('VARCHAR(36)');
        case 'enum':
            return ok(`VARCHAR(${Math.max(50, enumLength(type.values))})`, {
                ...(type.values.length > 0 && {
                    check: inList(target, type.values),
                }),
                loss:
                    type.values.length === 0
                        ? 'enum values are unknown; stored as text'
                        : undefined,
            });
        case 'set':
            return lossy('ARRAY', noNative(type, target, 'ARRAY'), {
                keyable: false,
            });
        case 'composite':
            return lossy('OBJECT', noNative(type, target, 'OBJECT'), {
                keyable: false,
            });
        case 'spatial':
            return ok(type.shape === 'geography' ? 'GEOGRAPHY' : 'GEOMETRY', {
                keyable: false,
            });
        case 'vector':
            return type.length
                ? ok(`VECTOR(FLOAT, ${type.length})`, { keyable: false })
                : lossy('ARRAY', noNative(type, target, 'ARRAY'), {
                      keyable: false,
                  });
        case 'array':
            return lossy(
                'ARRAY',
                'Snowflake arrays are untyped; the element type is not enforced',
                { keyable: false }
            );
        case 'interval':
        case 'xml':
        case 'network':
        case 'opaque':
            return varchar();
    }
};

// BigQuery

const bigQueryKeyTypes =
    /^(INT64|STRING|NUMERIC|BIGNUMERIC|DATE|DATETIME|TIMESTAMP|BOOL)\b/;

const renderBigQueryType: Renderer = (type, ctx) => {
    const { target } = ctx;
    const string = (as = 'STRING') => lossy(as, noNative(type, target, as));
    switch (type.kind) {
        case 'integer': {
            if (type.bits <= 64 && !(type.bits === 64 && type.unsigned)) {
                return ok('INT64', type.unsigned ? { check: nonNegative } : {});
            }
            const digits = integerDigits(type);
            return ok(
                digits <= 29
                    ? `NUMERIC(${digits}, 0)`
                    : `BIGNUMERIC(${Math.min(digits, 76)}, 0)`,
                {
                    ...(type.unsigned && { check: nonNegative }),
                    loss:
                        digits > 76
                            ? 'values are limited to 76 digits'
                            : undefined,
                }
            );
        }
        case 'decimal': {
            if (!type.precision) return ok('BIGNUMERIC');
            const scale = type.scale ?? 0;
            const integerPart = type.precision - scale;
            if (integerPart <= 29 && scale <= 9) {
                return ok(`NUMERIC(${type.precision}, ${scale})`);
            }
            if (integerPart <= 38 && scale <= 38) {
                return ok(`BIGNUMERIC(${type.precision}, ${scale})`);
            }
            return lossy('BIGNUMERIC', 'precision is limited to BIGNUMERIC');
        }
        case 'float':
            return ok('FLOAT64');
        case 'boolean':
            return ok('BOOL');
        case 'bits':
            return string('BYTES');
        case 'string':
            return ok(type.length ? `STRING(${type.length})` : 'STRING');
        case 'binary':
            return ok(type.length ? `BYTES(${type.length})` : 'BYTES');
        case 'date':
            return ok('DATE');
        case 'year':
            return string('INT64');
        case 'time':
            return ok('TIME', {
                loss: joinLoss(
                    fraction(type, 6, 6).loss,
                    type.tz ? 'the time zone is not stored' : undefined
                ),
            });
        case 'timestamp':
            return ok(type.tz ? 'TIMESTAMP' : 'DATETIME', {
                loss: fraction(type, 6, 6).loss,
            });
        case 'interval':
            return ok('INTERVAL');
        case 'json':
            return ok('JSON');
        case 'uuid':
        case 'xml':
        case 'network':
        case 'opaque':
            return string();
        case 'enum':
            return lossy(
                'STRING',
                'BigQuery has no enum type or CHECK constraint; stored as STRING and the allowed values are not enforced'
            );
        case 'set':
            return lossy(
                'ARRAY<STRING>',
                noNative(type, target, 'ARRAY<STRING>')
            );
        case 'composite': {
            const fields = type.type.fields ?? [];
            const rendered = fields.map((field) => ({
                name: field.field,
                type: renderBigQueryType(
                    parseCanonicalType(
                        field.type,
                        ctx.source ?? DatabaseType.GENERIC
                    ),
                    { ...ctx, key: false }
                ),
            }));
            if (
                rendered.length === 0 ||
                rendered.some(
                    ({ name, type }) =>
                        !/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) || type.loss
                )
            ) {
                return lossy('JSON', noNative(type, target, 'JSON'));
            }
            return ok(
                `STRUCT<${rendered.map(({ name, type }) => `${name} ${type.sql}`).join(', ')}>`
            );
        }
        case 'spatial':
            return ok('GEOGRAPHY', {
                loss:
                    type.shape === 'geography'
                        ? undefined
                        : 'BigQuery stores geometry as GEOGRAPHY (spherical)',
            });
        case 'vector':
            return ok('ARRAY<FLOAT64>');
        case 'array': {
            if (type.element.kind === 'array') {
                return lossy(
                    'JSON',
                    'BigQuery has no nested arrays; stored as JSON'
                );
            }
            const element = renderBigQueryType(type.element, {
                ...ctx,
                key: false,
            });
            return ok(`ARRAY<${element.sql}>`, { loss: element.loss });
        }
    }
};

const renderBigQuery: Renderer = (type, ctx) => {
    const rendered = renderBigQueryType(type, ctx);
    return { ...rendered, keyable: bigQueryKeyTypes.test(rendered.sql) };
};

// Generic SQL (portable names only)

const renderGeneric: Renderer = (type, ctx) => {
    const { target } = ctx;
    const text = (as = 'text') => lossy(as, noNative(type, target, as));
    switch (type.kind) {
        case 'integer': {
            const width = integerWidth(type);
            const check = type.unsigned ? { check: nonNegative } : {};
            if (width <= 16) return ok('smallint', check);
            if (width <= 32) return ok('int', check);
            if (width <= 64) return ok('bigint', check);
            return ok(`decimal(${integerDigits(type)}, 0)`, check);
        }
        case 'decimal':
            return ok(
                type.precision
                    ? `decimal(${type.precision}, ${type.scale ?? 0})`
                    : 'decimal'
            );
        case 'float':
            return ok(type.bits === 32 ? 'real' : 'double');
        case 'boolean':
            return ok('boolean');
        case 'string':
            if (type.length) {
                return ok(`${type.fixed ? 'char' : 'varchar'}(${type.length})`);
            }
            return ok('text');
        case 'binary':
            if (type.length) {
                return ok(
                    `${type.fixed ? 'binary' : 'varbinary'}(${type.length})`
                );
            }
            return ok('blob');
        case 'date':
            return ok('date');
        case 'time':
            return ok('time', {
                loss: type.tz ? 'the time zone is not stored' : undefined,
            });
        case 'timestamp':
            return ok('timestamp', {
                loss: type.tz
                    ? 'generic SQL timestamps carry no time zone'
                    : undefined,
            });
        case 'json':
            return ok('json');
        case 'uuid':
            return ok('uuid');
        case 'enum':
            return ok(`varchar(${Math.max(50, enumLength(type.values))})`, {
                ...(type.values.length > 0 && {
                    check: inList(target, type.values),
                }),
            });
        case 'bits':
            return text('varbinary(8)');
        case 'year':
            return text('smallint');
        case 'array':
        case 'composite':
        case 'set':
        case 'vector':
            return text('json');
        case 'interval':
        case 'xml':
        case 'network':
        case 'spatial':
        case 'opaque':
            return text();
    }
};

const renderers: Record<DatabaseType, Renderer> = {
    [DatabaseType.GENERIC]: renderGeneric,
    [DatabaseType.POSTGRESQL]: renderPostgres,
    [DatabaseType.COCKROACHDB]: renderPostgres,
    [DatabaseType.MYSQL]: renderMySQL,
    [DatabaseType.MARIADB]: renderMySQL,
    [DatabaseType.SQL_SERVER]: renderSQLServer,
    [DatabaseType.SQLITE]: renderSQLite,
    [DatabaseType.ORACLE]: renderOracle,
    [DatabaseType.CLICKHOUSE]: renderClickHouse,
    [DatabaseType.SNOWFLAKE]: renderSnowflake,
    [DatabaseType.BIGQUERY]: renderBigQuery,
};

export const renderType = (
    type: CanonicalType,
    ctx: TypeContext
): RenderedType => renderers[ctx.target](type, ctx);
