// @vitest-environment node
/**
 * Column types the way people and tools write them. The golden files list,
 * for each database, the type as written, as the diagram stores it and as it
 * is exported again. A type must come back with the same meaning.
 */
import { describe, expect, it } from 'vitest';
import { DatabaseType } from '@/lib/domain/database-type';
import { exportSQL } from '@/lib/data/sql-export/export-sql-script';
import { sqlImportToDiagramWithWarnings } from '@/lib/data/sql-import';
import { supportsAutoIncrementDataType } from '../data-types';
import { readTypedType, resolveTypeText } from '../resolve-type-text';

const written: Partial<Record<DatabaseType, string>> = {
    [DatabaseType.POSTGRESQL]: `
        integer; character varying(80); varchar; numeric(10, 2); decimal;
        double precision; float; float(10); float8; timestamp(3) with time zone;
        timestamp without time zone; timestamptz(3); time(6);
        time(3) with time zone; interval day to second; interval(6);
        interval year to month; bit(8); bit varying(5); bit varying;
        public.citext; pg_catalog.int4; public.geometry(Point,4326);
        vector(1536); "OrderStatus"; "OrderStatus"[]; public."OrderStatus";
        mood; mood[]; varchar(3)[]; numeric(12,4)[]; integer[][];
        integer ARRAY; integer ARRAY[4]; text[3]; bpchar(10); tsvector; oid;
        "char"; hstore; money; int4range; int4multirange; char(5);
        character(5); address; email`,
    [DatabaseType.COCKROACHDB]: `
        INT8; STRING; STRING(50); BYTES; DECIMAL(10,2); TIMESTAMPTZ(3); JSONB;
        INT8[]; FLOAT8; STRING[]; UUID; INET; GEOMETRY(POINT,4326)`,
    [DatabaseType.MYSQL]: `
        int(11); int unsigned; bigint(20) unsigned; int(5) unsigned zerofill;
        tinyint(1); tinyint(4); TINYINT(1) UNSIGNED; decimal(10,2);
        decimal(10,2) unsigned; decimal unsigned; numeric(8); double precision;
        double(8,3); float(7,4); float unsigned; datetime(3); timestamp(6);
        time(2); varchar(80); binary(16); varbinary(20); bit(8);
        set('a','B c'); enum('x','Y'); enum('it''s','a,b','(c)'); bool;
        integer; nvarchar(50); national varchar(20); year(4); year; longtext;
        mediumblob; json; geometry; vector(4)`,
    [DatabaseType.MARIADB]: `
        uuid; inet6; inet4; numeric(8,2); bool; varbinary(20);
        int(10) unsigned; json; vector(4)`,
    [DatabaseType.SQL_SERVER]: `
        [int]; [nvarchar](50); [varchar](max); nvarchar(MAX); decimal(18, 2);
        [decimal](18, 2); datetime2(7); datetime2; datetimeoffset(3); time(7);
        float(24); float(53); varbinary(max); [dbo].[Flag]; integer;
        double precision; sysname; [sys].[geography]; timestamp; rowversion;
        binary(8); xml; money; bit; uniqueidentifier; sql_variant;
        hierarchyid; ntext; image`,
    [DatabaseType.SQLITE]: `
        INTEGER; VARCHAR(255); DECIMAL(10,2); DECIMAL(10, 2); UNSIGNED BIG INT;
        NVARCHAR(100); DOUBLE PRECISION; BOOLEAN; datetime; JSON; INT2;
        NATIVE CHARACTER(70); CLOB`,
    [DatabaseType.ORACLE]: `
        VARCHAR2(50 CHAR); VARCHAR2(50 BYTE); VARCHAR2(50); NUMBER;
        NUMBER(10); NUMBER(10,2); NUMBER(*,0); NUMBER(*); DECIMAL;
        NUMERIC(10,2); INTEGER; INT; SMALLINT; REAL; DOUBLE PRECISION;
        TIMESTAMP(6) WITH TIME ZONE; TIMESTAMP(3) WITH LOCAL TIME ZONE;
        TIMESTAMP(6); INTERVAL DAY(2) TO SECOND(6); INTERVAL YEAR TO MONTH;
        INTERVAL YEAR(4) TO MONTH; LONG RAW; MDSYS.SDO_GEOMETRY; FLOAT(126);
        RAW(16); VARCHAR(20); XMLTYPE; NUMBER(5,-2); CLOB; UROWID(4000); JSON;
        NCHAR(10); CHARACTER VARYING(20)`,
    [DatabaseType.CLICKHOUSE]: `
        String; LowCardinality(String); DateTime64(3); DateTime64(3, 'UTC');
        DateTime('Europe/Berlin'); Enum8('a' = 1, 'B' = 2); Decimal(10, 2);
        Decimal64(4); Array(String); Array(Nullable(String)); FixedString(16);
        Map(String, UInt64); AggregateFunction(sum, UInt64); Nullable(Int32);
        Tuple(a String, b Int64); UInt8; Bool; UUID`,
    [DatabaseType.SNOWFLAKE]: `
        NUMBER(38,0); VARCHAR(16777216); TIMESTAMP_NTZ(9); VARIANT; GEOGRAPHY;
        VECTOR(FLOAT, 256); STRING; CHAR(3); DOUBLE PRECISION;
        CHARACTER VARYING(20); BINARY(16); TIME(3); TEXT; FLOAT8;
        NUMERIC(12,4)`,
    [DatabaseType.BIGQUERY]: `
        STRING(50); NUMERIC(10,2); ARRAY<STRING>;
        ARRAY<STRUCT<firstName STRING, n INT64>>; STRUCT<x INT64>; INT64;
        BIGNUMERIC(40, 10); DECIMAL(10,2); INTEGER; BYTES(16); RANGE<DATE>;
        JSON; TIMESTAMP`,
};

const before = `
CREATE TYPE "OrderStatus" AS ENUM ('New', 'Paid');
CREATE TYPE mood AS ENUM ('sad', 'ok');
CREATE TYPE address AS (street text, zip varchar(10));
CREATE DOMAIN email AS varchar(120);
`;

const list = (text: string) =>
    text
        .split(';')
        .map((type) => type.trim())
        .filter(Boolean);

const roundTrip = async (type: string, databaseType: DatabaseType) => {
    const script =
        databaseType === DatabaseType.POSTGRESQL
            ? `${before}CREATE TABLE items (val ${type}, last date);`
            : `CREATE TABLE items (val ${type}, last date);`;
    const { diagram } = await sqlImportToDiagramWithWarnings({
        sqlContent: script,
        sourceDatabaseType: databaseType,
        targetDatabaseType: databaseType,
    });
    const [field, last] = diagram.tables![0].fields;
    expect(last?.name, `the column after ${type}`).toBe('last');

    const { characterMaximumLength: length, precision, scale } = field;
    const stored = [
        field.type.name,
        field.isArray ? '[]' : '',
        length ? ` length ${length}` : '',
        precision === undefined ? '' : ` precision ${precision}`,
        scale === undefined ? '' : ` scale ${scale}`,
        field.collation ? ` collation ${field.collation}` : '',
    ].join('');
    const { sql } = exportSQL(diagram, databaseType);
    const [, exported] = /^\s*["`[]?val["`\]]?\s+(.*?),?$/im.exec(sql) ?? [];
    return `${type}  ->  ${stored}  ->  ${exported}`;
};

describe('types as they are written', () => {
    it.each(Object.keys(written) as DatabaseType[])(
        '%s: written, stored, exported',
        async (databaseType) => {
            const lines: string[] = [];
            for (const type of list(written[databaseType]!)) {
                lines.push(await roundTrip(type, databaseType));
            }
            await expect(`${lines.join('\n')}\n`).toMatchFileSnapshot(
                `./__goldens__/written.${databaseType}.txt`
            );
        }
    );
});

describe('resolveTypeText', () => {
    it('stores sizes where a field has a place for them', () => {
        expect(
            resolveTypeText('character varying(80)', DatabaseType.POSTGRESQL)
        ).toEqual({
            type: { id: 'varchar', name: 'varchar' },
            characterMaximumLength: '80',
        });
        expect(resolveTypeText('DECIMAL(10, 2)', DatabaseType.MYSQL)).toEqual({
            type: { id: 'decimal', name: 'decimal' },
            precision: 10,
            scale: 2,
        });
        expect(
            resolveTypeText('nvarchar(MAX)', DatabaseType.SQL_SERVER)
        ).toEqual({
            type: { id: 'nvarchar', name: 'nvarchar' },
            characterMaximumLength: 'max',
        });
    });

    it('keeps everything else in the name of the type', () => {
        expect(
            resolveTypeText('INT UNSIGNED', DatabaseType.MYSQL).type
        ).toEqual({ id: 'int', name: 'int unsigned' });
        expect(
            resolveTypeText("SET('a','B')", DatabaseType.MYSQL).type
        ).toEqual({ id: 'set', name: "set('a','B')" });
        expect(
            resolveTypeText('geometry(Point,4326)', DatabaseType.POSTGRESQL)
                .type
        ).toEqual({ id: 'geometry', name: 'geometry(Point,4326)' });
    });

    it('drops widths that mean nothing, but not TINYINT(1)', () => {
        expect(resolveTypeText('int(11)', DatabaseType.MYSQL).type.name).toBe(
            'int'
        );
        expect(
            resolveTypeText('tinyint(1)', DatabaseType.MYSQL).type.name
        ).toBe('tinyint(1)');
    });

    it('takes a column without a type for BLOB in SQLite only', () => {
        expect(resolveTypeText('', DatabaseType.SQLITE).type.id).toBe('blob');
        expect(resolveTypeText('', DatabaseType.MYSQL).type.id).toBe('text');
    });
});

describe('readTypedType', () => {
    const { BIGQUERY, MYSQL, ORACLE, POSTGRESQL, SNOWFLAKE, SQLITE } =
        DatabaseType;

    it.each<[string, DatabaseType, string]>([
        ['INT UNSIGNED', MYSQL, 'int unsigned'],
        ["set('a','b')", MYSQL, "set('a','b')"],
        ['VARCHAR2(50 CHAR)', ORACLE, 'varchar2(50 CHAR)'],
        ['citext', POSTGRESQL, 'citext'],
        ['order_state', POSTGRESQL, 'order_state'],
        ['STRUCT<a INT64, b STRING>', BIGQUERY, 'struct<a INT64, b STRING>'],
    ])('takes %s in %s', (text, databaseType, name) => {
        const typed = readTypedType(text, databaseType);
        expect(typed?.type.name.toLowerCase()).toBe(name.toLowerCase());
        expect(typed?.isArray).toBe(false);
    });

    it('takes arrays', () => {
        expect(readTypedType('varchar(3)[]', POSTGRESQL)).toMatchObject({
            type: { id: 'varchar' },
            characterMaximumLength: '3',
            isArray: true,
        });
    });

    it.each<[string, DatabaseType]>([
        ['decimal(10', MYSQL],
        ["enum('a", MYSQL],
        ['ARRAY<INT64', BIGQUERY],
        ['order_state', MYSQL],
        ['order_state', SNOWFLAKE],
        ['order_state', SQLITE],
        ['order state', POSTGRESQL],
        ["x'; drop", POSTGRESQL],
        ['(', POSTGRESQL],
    ])('does not take %s in %s', (text, databaseType) => {
        expect(readTypedType(text, databaseType)).toBeUndefined();
    });
});

describe('supportsAutoIncrementDataType', () => {
    it('looks past the details of a type', () => {
        for (const name of ['int', 'INT(5)', 'bigint unsigned', 'number']) {
            expect(supportsAutoIncrementDataType(name)).toBe(true);
        }
        for (const name of ['varchar', 'point', 'interval', 'unsigned']) {
            expect(supportsAutoIncrementDataType(name)).toBe(false);
        }
    });
});
