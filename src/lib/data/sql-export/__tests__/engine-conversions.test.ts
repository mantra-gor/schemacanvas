import { describe, expect, it } from 'vitest';
import { DatabaseType as D } from '@/lib/domain/database-type';
import { exportSQL } from '../export-sql-script';
import { quoteIdentifier } from '../engine/identifiers';
import type { TinyColumn } from './fixtures/tiny-diagram';
import { columnLine, tinyDiagram } from './fixtures/tiny-diagram';

const line = (source: D, column: TinyColumn, target: D) => {
    const { sql, warnings } = exportSQL(tinyDiagram(source, [column]), target);
    return {
        line: columnLine(sql, quoteIdentifier(target, column.name)),
        sql,
        warnings,
    };
};

describe('type conversion', () => {
    it.each([
        [D.MYSQL, 'DATETIME(6)'],
        [D.SQL_SERVER, 'DATETIMEOFFSET'],
        [D.ORACLE, 'TIMESTAMP WITH TIME ZONE'],
        [D.SNOWFLAKE, 'TIMESTAMP_TZ'],
        [D.BIGQUERY, 'TIMESTAMP'],
        [D.CLICKHOUSE, "Nullable(DateTime64(6, 'UTC'))"],
        [D.COCKROACHDB, 'timestamptz'],
    ])('timestamptz -> %s is %s', (target, type) => {
        const result = line(
            D.POSTGRESQL,
            { name: 'c', type: 'timestamptz' },
            target
        );
        expect(result.line).toBe(`${quoteIdentifier(target, 'c')} ${type}`);
    });

    it('reports the lost time zone where the target has none', () => {
        const { warnings } = line(
            D.POSTGRESQL,
            { name: 'c', type: 'timestamptz' },
            D.MYSQL
        );
        expect(warnings).toEqual([
            'Type approximated (MySQL DATETIME does not store a time zone): t.c.',
        ]);
    });

    it.each([
        [D.POSTGRESQL, '"c" numeric(12, 4)'],
        [D.MYSQL, '`c` DECIMAL(12, 4)'],
        [D.ORACLE, '"c" NUMBER(12, 4)'],
        [D.SNOWFLAKE, '"c" NUMBER(12, 4)'],
        [D.BIGQUERY, '`c` NUMERIC(12, 4)'],
        [D.CLICKHOUSE, '`c` Nullable(Decimal(12, 4))'],
    ])('precision and scale survive to %s', (target, expected) => {
        const result = line(
            D.POSTGRESQL,
            { name: 'c', type: 'numeric', precision: 12, scale: 4 },
            target
        );
        expect(result.line).toBe(expected);
    });

    it.each([
        [D.POSTGRESQL, '"c" bigint', '"c" >= 0'],
        [D.SQL_SERVER, '[c] BIGINT', '[c] >= 0'],
        [D.ORACLE, '"c" NUMBER(10)', '"c" >= 0'],
        [D.CLICKHOUSE, '`c` Nullable(UInt32)', undefined],
    ])('unsigned int -> %s widens or checks', (target, expected, check) => {
        const result = line(
            D.MYSQL,
            { name: 'c', type: 'int unsigned' },
            target
        );
        expect(result.line).toBe(expected);
        if (check) expect(result.sql).toContain(`CHECK (${check})`);
        expect(result.warnings).toEqual([]);
    });

    it.each([
        [D.MYSQL, '`c` JSON'],
        [D.SQL_SERVER, '[c] NVARCHAR(MAX)'],
        [D.SQLITE, '"c" JSON'],
        [D.ORACLE, '"c" CLOB'],
        [D.SNOWFLAKE, '"c" ARRAY'],
        [D.BIGQUERY, '`c` ARRAY<INT64>'],
        [D.CLICKHOUSE, '`c` Array(Int32)'],
        [D.COCKROACHDB, '"c" int4[]'],
    ])('int[] -> %s', (target, expected) => {
        const result = line(
            D.POSTGRESQL,
            { name: 'c', type: 'int', isArray: true },
            target
        );
        expect(result.line).toBe(expected);
        if (target !== D.COCKROACHDB && target !== D.BIGQUERY) {
            expect(result.warnings.join('\n')).toMatch(/: t\.c\.$/);
        }
    });

    it.each([
        [D.MYSQL, '`c` CHAR(36)'],
        [D.MARIADB, '`c` UUID'],
        [D.SQL_SERVER, '[c] UNIQUEIDENTIFIER'],
        [D.ORACLE, '"c" RAW(16)'],
        [D.CLICKHOUSE, '`c` Nullable(UUID)'],
        [D.BIGQUERY, '`c` STRING'],
    ])('uuid -> %s', (target, expected) => {
        expect(
            line(D.POSTGRESQL, { name: 'c', type: 'uuid' }, target).line
        ).toBe(expected);
    });

    it.each([
        [D.POSTGRESQL, '"c" boolean'],
        [D.MYSQL, '`c` TINYINT(1)'],
        [D.SQL_SERVER, '[c] BIT'],
        [D.ORACLE, '"c" NUMBER(1)'],
        [D.BIGQUERY, '`c` BOOL'],
        [D.CLICKHOUSE, '`c` Nullable(Bool)'],
    ])('SQL Server bit -> %s', (target, expected) => {
        expect(
            line(D.SQL_SERVER, { name: 'c', type: 'bit' }, target).line
        ).toBe(expected);
    });

    it('Oracle NUMBER(19) is a 64-bit integer elsewhere', () => {
        expect(
            line(
                D.ORACLE,
                { name: 'c', type: 'NUMBER', precision: 19 },
                D.MYSQL
            ).line
        ).toBe('`c` BIGINT');
        expect(
            line(
                D.ORACLE,
                { name: 'c', type: 'NUMBER', precision: 20 },
                D.MYSQL
            ).line
        ).toBe('`c` DECIMAL(20, 0)');
    });

    it('binary types', () => {
        expect(
            line(D.POSTGRESQL, { name: 'c', type: 'bytea' }, D.MYSQL).line
        ).toBe('`c` LONGBLOB');
        expect(
            line(D.POSTGRESQL, { name: 'c', type: 'bytea' }, D.SQL_SERVER).line
        ).toBe('[c] VARBINARY(MAX)');
        expect(
            line(D.POSTGRESQL, { name: 'c', type: 'bytea' }, D.BIGQUERY).line
        ).toBe('`c` BYTES');
    });
});

describe('default translation', () => {
    it.each([
        [D.MYSQL, 'DEFAULT CURRENT_TIMESTAMP(6)'],
        [D.SQL_SERVER, 'DEFAULT GETDATE()'],
        [D.SQLITE, 'DEFAULT CURRENT_TIMESTAMP'],
        [D.ORACLE, 'DEFAULT CURRENT_TIMESTAMP'],
        [D.CLICKHOUSE, 'DEFAULT now64(6)'],
        [D.SNOWFLAKE, 'DEFAULT CURRENT_TIMESTAMP()'],
        [D.BIGQUERY, 'DEFAULT CURRENT_DATETIME()'],
    ])('now() -> %s', (target, expected) => {
        const result = line(
            D.POSTGRESQL,
            { name: 'c', type: 'timestamp', default: 'now()' },
            target
        );
        expect(result.line.endsWith(expected)).toBe(true);
    });

    it.each([
        [D.SQL_SERVER, 'GETDATE()', D.POSTGRESQL, 'CURRENT_TIMESTAMP'],
        [D.ORACLE, 'SYSTIMESTAMP', D.POSTGRESQL, 'CURRENT_TIMESTAMP'],
        [D.ORACLE, 'SYSTIMESTAMP', D.SQL_SERVER, 'GETDATE()'],
    ])('%s %s -> %s', (source, value, target, expected) => {
        const type = source === D.SQL_SERVER ? 'datetime2' : 'TIMESTAMP';
        const result = line(
            source,
            { name: 'c', type, default: value },
            target
        );
        expect(result.line.endsWith(`DEFAULT ${expected}`)).toBe(true);
    });

    it.each([
        [D.POSTGRESQL, 'gen_random_uuid()'],
        [D.MYSQL, '(UUID())'],
        [D.SQL_SERVER, 'newid()'],
        [D.ORACLE, 'SYS_GUID()'],
        [D.CLICKHOUSE, 'generateUUIDv4()'],
        [D.SNOWFLAKE, 'UUID_STRING()'],
        [D.BIGQUERY, 'GENERATE_UUID()'],
    ])('uuid generator -> %s', (target, expected) => {
        const result = line(
            D.SQL_SERVER,
            { name: 'c', type: 'uniqueidentifier', default: '(newid())' },
            target
        );
        expect(result.line.endsWith(`DEFAULT ${expected}`)).toBe(true);
    });

    it.each([
        [D.POSTGRESQL, 'TRUE'],
        [D.MYSQL, 'TRUE'],
        [D.SQL_SERVER, '1'],
        [D.ORACLE, '1'],
        [D.BIGQUERY, 'TRUE'],
    ])('boolean default -> %s', (target, expected) => {
        const result = line(
            D.SQL_SERVER,
            { name: 'c', type: 'bit', default: '((1))' },
            target
        );
        expect(result.line.endsWith(`DEFAULT ${expected}`)).toBe(true);
    });

    it('drops casts and keeps quoted strings', () => {
        expect(
            line(
                D.POSTGRESQL,
                { name: 'c', type: 'text', default: "'x'::text" },
                D.SQL_SERVER
            ).line
        ).toBe("[c] NVARCHAR(MAX) DEFAULT N'x'");
        expect(
            line(
                D.POSTGRESQL,
                {
                    name: 'c',
                    type: 'varchar',
                    length: '20',
                    default: "'O''Brien'",
                },
                D.BIGQUERY
            ).line
        ).toBe("`c` STRING(20) DEFAULT 'O\\'Brien'");
    });

    it('re-escapes backslashes between dialects', () => {
        const column = {
            name: 'c',
            type: 'varchar',
            length: '10',
            default: "'a\\\\b'",
        };
        expect(line(D.MYSQL, column, D.POSTGRESQL).line).toBe(
            `"c" varchar(10) DEFAULT 'a\\b'`
        );
        expect(line(D.MYSQL, column, D.SNOWFLAKE).line).toBe(
            `"c" VARCHAR(10) DEFAULT 'a\\\\b'`
        );
    });

    it('nextval becomes an identity column in other dialects', () => {
        const column = {
            name: 'c',
            type: 'integer',
            default: "nextval('t_c_seq'::regclass)",
            nullable: false,
            primaryKey: true,
        };
        expect(line(D.POSTGRESQL, column, D.SQL_SERVER).line).toBe(
            '[c] INT IDENTITY(1,1) NOT NULL'
        );
        expect(line(D.POSTGRESQL, column, D.MYSQL).line).toBe(
            '`c` INT NOT NULL AUTO_INCREMENT'
        );
        const same = line(D.POSTGRESQL, column, D.POSTGRESQL);
        expect(same.sql).toContain('CREATE SEQUENCE IF NOT EXISTS "t_c_seq";');
        expect(same.line).toBe(
            `"c" integer NOT NULL DEFAULT nextval('"t_c_seq"')`
        );
    });

    it('reports a default it cannot translate', () => {
        const { line: l, warnings } = line(
            D.POSTGRESQL,
            { name: 'c', type: 'uuid', default: 'gen_random_uuid()' },
            D.GENERIC
        );
        expect(l).toBe('"c" uuid');
        expect(warnings).toEqual([
            'Default value not exported (Generic SQL has no UUID generator; the default was left out): t.c.',
        ]);
    });
});

describe('warnings', () => {
    const simple = (source: D) => ({
        ...tinyDiagram(source, [
            { name: 'id', type: 'int', primaryKey: true },
            { name: 'name', type: 'varchar', length: '100', nullable: false },
            { name: 'parent_id', type: 'int' },
        ]),
        relationships: [
            {
                id: 'r',
                name: 'parent_fk',
                sourceTableId: 't1',
                sourceFieldId: 'f0',
                targetTableId: 't1',
                targetFieldId: 'f2',
                sourceCardinality: 'one' as const,
                targetCardinality: 'many' as const,
                createdAt: 0,
            },
        ],
    });

    it.each(Object.values(D))(
        'no warnings when nothing is lost: %s -> same dialect',
        (dialect) => {
            if (dialect === D.CLICKHOUSE) return; // no foreign keys at all
            const { warnings, sql } = exportSQL(simple(dialect), dialect);
            expect(warnings).toEqual([]);
            expect(sql).not.toContain('-- Notes:');
        }
    );

    it.each([
        D.MYSQL,
        D.MARIADB,
        D.SQL_SERVER,
        D.COCKROACHDB,
        D.ORACLE,
        D.SNOWFLAKE,
    ])('no warnings when nothing is lost: postgresql -> %s', (target) => {
        expect(exportSQL(simple(D.POSTGRESQL), target).warnings).toEqual([]);
    });

    it.each([
        ['serial', 'int'],
        ['serial', 'integer'],
        ['bigserial', 'bigint'],
        ['smallserial', 'smallint'],
    ])(
        'a %s key referenced by an %s column is not a type mismatch',
        (keyType, columnType) => {
            const diagram = simple(D.POSTGRESQL);
            diagram.tables![0].fields[0].type = { id: keyType, name: keyType };
            diagram.tables![0].fields[2].type = {
                id: columnType,
                name: columnType,
            };
            expect(exportSQL(diagram, D.POSTGRESQL).warnings).toEqual([]);
        }
    );

    it('a dropped CHECK names the table and the rule', () => {
        const diagram = tinyDiagram(
            D.POSTGRESQL,
            [{ name: 'qty', type: 'int' }],
            {
                checkConstraints: [
                    { id: 'c', expression: 'qty > 0', createdAt: 0 },
                ],
            }
        );
        expect(exportSQL(diagram, D.BIGQUERY).warnings).toEqual([
            'BigQuery has no CHECK constraints; not exported: t: qty > 0.',
        ]);
    });
});
