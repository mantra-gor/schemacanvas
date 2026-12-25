import { DatabaseType } from '@/lib/domain/database-type';
import type { DataType, DataTypeData } from '@/lib/data/data-types/data-types';
import { dataTypeMap } from '@/lib/data/data-types/data-types';

type TypeFamily =
    | 'boolean'
    | 'smallint'
    | 'integer'
    | 'bigint'
    | 'hugeint'
    | 'decimal'
    | 'float'
    | 'double'
    | 'char'
    | 'varchar'
    | 'text'
    | 'uuid'
    | 'json'
    | 'date'
    | 'time'
    | 'timestamp'
    | 'timestamptz'
    | 'binary'
    | 'interval'
    | 'other';

// Candidate type ids per family, best first. The first one the target
// dialect knows is used.
const familyCandidates: Record<TypeFamily, string[]> = {
    boolean: ['boolean', 'bool', 'bit', 'number'],
    smallint: ['smallint', 'int16', 'int2', 'tinyint', 'integer', 'number'],
    integer: ['integer', 'int', 'int32', 'int4', 'number', 'int64'],
    bigint: ['bigint', 'int64', 'int8', 'number', 'integer'],
    hugeint: ['numeric', 'decimal', 'number', 'bignumeric', 'int128'],
    decimal: ['decimal', 'numeric', 'number', 'bignumeric'],
    float: ['real', 'float', 'float4', 'float32', 'binary_float', 'float64'],
    double: [
        'double_precision',
        'double',
        'float8',
        'float64',
        'binary_double',
        'float',
    ],
    char: ['char', 'nchar', 'fixedstring', 'string', 'varchar'],
    varchar: ['varchar', 'varchar2', 'nvarchar', 'string', 'text'],
    text: ['text', 'clob', 'string', 'longtext', 'ntext', 'varchar'],
    uuid: ['uuid', 'uniqueidentifier', 'char', 'varchar', 'string'],
    json: ['json', 'jsonb', 'variant', 'object', 'text', 'clob', 'string'],
    date: ['date'],
    time: ['time', 'time_without_time_zone'],
    timestamp: [
        'timestamp',
        'datetime2',
        'datetime',
        'timestamp_ntz',
        'datetime64',
    ],
    timestamptz: [
        'timestamptz',
        'timestamp_with_time_zone',
        'datetimeoffset',
        'timestamp_tz',
        'timestamp',
        'datetime',
    ],
    binary: ['bytea', 'blob', 'varbinary', 'binary', 'bytes', 'raw', 'string'],
    interval: ['interval', 'varchar', 'string'],
    other: ['varchar', 'varchar2', 'string', 'text'],
};

const exactFamilies: Record<string, TypeFamily> = {
    boolean: 'boolean',
    bool: 'boolean',
    tinyint: 'smallint',
    smallint: 'smallint',
    int2: 'smallint',
    int16: 'smallint',
    uint8: 'smallint',
    uint16: 'smallint',
    byteint: 'smallint',
    smallserial: 'smallint',
    mediumint: 'integer',
    int: 'integer',
    integer: 'integer',
    int4: 'integer',
    int32: 'integer',
    uint32: 'bigint',
    serial: 'integer',
    bigint: 'bigint',
    int64: 'bigint',
    uint64: 'bigint',
    bigserial: 'bigint',
    int128: 'hugeint',
    int256: 'hugeint',
    uint128: 'hugeint',
    uint256: 'hugeint',
    decimal: 'decimal',
    numeric: 'decimal',
    number: 'decimal',
    bignumeric: 'decimal',
    money: 'decimal',
    smallmoney: 'decimal',
    real: 'float',
    float4: 'float',
    float32: 'float',
    binary_float: 'float',
    float: 'double',
    double: 'double',
    double_precision: 'double',
    float8: 'double',
    float64: 'double',
    binary_double: 'double',
    char: 'char',
    character: 'char',
    nchar: 'char',
    fixedstring: 'char',
    varchar: 'varchar',
    character_varying: 'varchar',
    varchar2: 'varchar',
    nvarchar: 'varchar',
    nvarchar2: 'varchar',
    string: 'varchar',
    text: 'text',
    tinytext: 'text',
    mediumtext: 'text',
    longtext: 'text',
    ntext: 'text',
    clob: 'text',
    nclob: 'text',
    uuid: 'uuid',
    uniqueidentifier: 'uuid',
    json: 'json',
    jsonb: 'json',
    variant: 'json',
    object: 'json',
    struct: 'json',
    xml: 'text',
    xmltype: 'text',
    date: 'date',
    date32: 'date',
    time: 'time',
    time_without_time_zone: 'time',
    timetz: 'time',
    time_with_time_zone: 'time',
    timestamp: 'timestamp',
    timestamp_without_time_zone: 'timestamp',
    datetime: 'timestamp',
    datetime2: 'timestamp',
    datetime64: 'timestamp',
    smalldatetime: 'timestamp',
    timestamp_ntz: 'timestamp',
    timestamptz: 'timestamptz',
    timestamp_with_time_zone: 'timestamptz',
    timestamp_with_local_time_zone: 'timestamptz',
    timestamp_tz: 'timestamptz',
    timestamp_ltz: 'timestamptz',
    datetimeoffset: 'timestamptz',
    bytea: 'binary',
    blob: 'binary',
    tinyblob: 'binary',
    mediumblob: 'binary',
    longblob: 'binary',
    binary: 'binary',
    varbinary: 'binary',
    bytes: 'binary',
    raw: 'binary',
    image: 'binary',
    interval: 'interval',
};

const normalize = (id: string) => id.trim().toLowerCase().replace(/\s+/g, '_');

const classify = (type: DataType, source: DatabaseType): TypeFamily => {
    const id = normalize(type.id);

    // The same spelling means different things in different dialects.
    if (id === 'bit') {
        return source === DatabaseType.SQL_SERVER ? 'boolean' : 'binary';
    }
    if (id === 'int8') {
        return source === DatabaseType.CLICKHOUSE ? 'smallint' : 'bigint';
    }
    if (id === 'timestamp' && source === DatabaseType.SQL_SERVER) {
        return 'binary';
    }

    return exactFamilies[id] ?? 'other';
};

const isAutoIncrementType = (id: string) =>
    ['serial', 'bigserial', 'smallserial'].includes(normalize(id));

export interface ConvertedType {
    type: DataType;
    data?: DataTypeData;
    /** The source type was a serial type: the column auto-increments. */
    autoIncrement: boolean;
}

/** Finds the closest data type of `target` for a type of `source`. */
export const convertDataType = (
    type: DataType,
    source: DatabaseType,
    target: DatabaseType
): ConvertedType => {
    const targetTypes = dataTypeMap[target];
    const autoIncrement = isAutoIncrementType(type.id);

    if (source === target) {
        return {
            type,
            data: targetTypes.find((candidate) => candidate.id === type.id),
            autoIncrement: false,
        };
    }

    const id = normalize(type.id);
    const exact = targetTypes.find((candidate) => candidate.id === id);
    // ClickHouse Int8, SQL Server timestamp and bit mean other types elsewhere.
    const isAmbiguous =
        (id === 'int8' && source === DatabaseType.CLICKHOUSE) ||
        (id === 'timestamp' && source === DatabaseType.SQL_SERVER) ||
        (id === 'bit' && source === DatabaseType.SQL_SERVER);
    if (exact && !autoIncrement && !isAmbiguous) {
        return {
            type: { id: exact.id, name: exact.name },
            data: exact,
            autoIncrement,
        };
    }

    const family = classify(type, source);
    for (const candidateId of [
        ...familyCandidates[family],
        ...familyCandidates.other,
    ]) {
        const candidate = targetTypes.find((t) => t.id === candidateId);
        if (candidate) {
            return {
                type: { id: candidate.id, name: candidate.name },
                data: candidate,
                autoIncrement,
            };
        }
    }

    const fallback = targetTypes[0];
    return {
        type: { id: fallback.id, name: fallback.name },
        data: fallback,
        autoIncrement,
    };
};

/** The JSON-like type of a dialect, used for arrays a dialect cannot store. */
export const getJsonLikeType = (target: DatabaseType): DataType =>
    convertDataType({ id: 'json', name: 'json' }, DatabaseType.GENERIC, target)
        .type;

export const getTextLikeType = (target: DatabaseType): DataType =>
    convertDataType(
        { id: 'varchar', name: 'varchar' },
        DatabaseType.GENERIC,
        target
    ).type;
