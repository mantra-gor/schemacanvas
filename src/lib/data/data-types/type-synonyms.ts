import { DatabaseType } from '@/lib/domain/database-type';

/**
 * Other spellings of a database's own types, mapped to the id of the type in
 * its list. Only exact equivalents belong here: a spelling that is missing is
 * kept as written, which is better than changing what a column can hold.
 *
 * PostgreSQL has its own map next to its type list.
 */
const mysqlSynonyms: Record<string, string> = {
    integer: 'int',
    int1: 'tinyint',
    int2: 'smallint',
    int3: 'mediumint',
    middleint: 'mediumint',
    int4: 'int',
    int8: 'bigint',
    dec: 'decimal',
    fixed: 'decimal',
    numeric: 'decimal',
    float4: 'float',
    float8: 'double',
    real: 'double',
    'double precision': 'double',
    bool: 'boolean',
    character: 'char',
    'national char': 'char',
    'national character': 'char',
    'character varying': 'varchar',
    'char varying': 'varchar',
    'national varchar': 'varchar',
    'national char varying': 'varchar',
    'national character varying': 'varchar',
    long: 'mediumtext',
    'long varchar': 'mediumtext',
    'long varbinary': 'mediumblob',
    'char byte': 'binary',
    geomcollection: 'geometrycollection',
};

const sqlServerSynonyms: Record<string, string> = {
    integer: 'int',
    dec: 'decimal',
    'double precision': 'float',
    character: 'char',
    'char varying': 'varchar',
    'character varying': 'varchar',
    'national char': 'nchar',
    'national character': 'nchar',
    'national char varying': 'nvarchar',
    'national character varying': 'nvarchar',
    'national text': 'ntext',
    'binary varying': 'varbinary',
};

const oracleSynonyms: Record<string, string> = {
    varchar: 'varchar2',
    'char varying': 'varchar2',
    'character varying': 'varchar2',
    character: 'char',
    'national char': 'nchar',
    'national character': 'nchar',
    'nchar varying': 'nvarchar2',
    'national char varying': 'nvarchar2',
    'national character varying': 'nvarchar2',
    'long varchar': 'long',
};

const cockroachdbSynonyms: Record<string, string> = {
    string: 'text',
    bytes: 'bytea',
    blob: 'bytea',
    int64: 'bigint',
};

export const typeSynonyms: Partial<
    Record<DatabaseType, Record<string, string>>
> = {
    [DatabaseType.MYSQL]: mysqlSynonyms,
    [DatabaseType.MARIADB]: mysqlSynonyms,
    [DatabaseType.SQL_SERVER]: sqlServerSynonyms,
    [DatabaseType.ORACLE]: oracleSynonyms,
    [DatabaseType.COCKROACHDB]: cockroachdbSynonyms,
};
