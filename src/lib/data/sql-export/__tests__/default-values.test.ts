// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { PGlite } from '@electric-sql/pglite';
import { DatabaseType as D } from '@/lib/domain/database-type';
import { exportSQL } from '../export-sql-script';
import { quoteIdentifier } from '../engine/identifiers';
import { columnLine, tinyDiagram } from './fixtures/tiny-diagram';

const exportDefault = (
    database: D,
    type: string,
    value: string,
    target = database
): string | undefined => {
    const diagram = tinyDiagram(database, [
        { name: 'c', type, default: value },
    ]);
    return columnLine(
        exportSQL(diagram, target).sql,
        quoteIdentifier(target, 'c')
    ).split(' DEFAULT ')[1];
};

describe('defaults the way people type them', () => {
    it.each([
        [D.POSTGRESQL, 'timestamp', 'NOW', 'CURRENT_TIMESTAMP'],
        [D.POSTGRESQL, 'uuid', 'gen_random_uuid', 'gen_random_uuid()'],
        [D.POSTGRESQL, 'date', 'current_date', 'current_date'],
        [D.POSTGRESQL, 'text', 'user', 'user'],
        [D.POSTGRESQL, 'text', 'active', "'active'"],
        [D.POSTGRESQL, 'text', '"active"', "'active'"],
        [D.MYSQL, 'datetime(6)', 'now', 'CURRENT_TIMESTAMP(6)'],
        [D.MYSQL, 'varchar', 'user', "'user'"],
        [D.MYSQL, 'char', 'uuid()', '(uuid())'],
        [D.SQL_SERVER, 'datetime', 'getdate', 'GETDATE()'],
        [D.SQLITE, 'text', 'user', "'user'"],
        [D.SQLITE, 'text', "datetime('now')", "(datetime('now'))"],
    ])('%s %s: %s -> %s', (database, type, value, expected) => {
        expect(exportDefault(database, type, value)).toBe(expected);
    });
});

describe('quotes that were escaped twice', () => {
    it.each([
        ["''free''", "'free'"],
        ["'''open''", "'open'"],
        ["'''#999999''", "'#999999'"],
        ["''it''s''", "'it''s'"],
        ["'Ancient\\'s Wisdom'", "'Ancient''s Wisdom'"],
        // These are fine
        ["''", "''"],
        ["'''quoted'''", "'''quoted'''"],
        ["'it''s'", "'it''s'"],
        ["'C:\\'", "'C:\\'"],
        ["'' || 'x' || ''", "('' || 'x' || '')"],
    ])('%s -> %s', (value, expected) => {
        expect(exportDefault(D.POSTGRESQL, 'text', value)).toBe(expected);
    });

    it('MySQL escapes with a backslash itself', () => {
        expect(exportDefault(D.MYSQL, 'varchar', "'it\\'s'")).toBe("'it''s'");
    });
});

describe('the text of CURRENT_DATE in PostgreSQL 9', () => {
    it.each([
        ['date', "('now'::text)::date", 'CURRENT_DATE'],
        ['time', "('now'::text)::time with time zone", 'LOCALTIME'],
        ['timestamp', "('now')", 'CURRENT_TIMESTAMP'],
        ['text', "'now'::text", "'now'"],
    ])('%s: %s -> %s', (type, value, expected) => {
        expect(exportDefault(D.POSTGRESQL, type, value)).toBe(expected);
    });

    it('is the current date for the other databases too', () => {
        expect(
            exportDefault(
                D.POSTGRESQL,
                'date',
                "('now'::text)::date",
                D.SQL_SERVER
            )
        ).toBe('CAST(GETDATE() AS DATE)');
    });
});

describe('functions and expressions stay as they are in their own database', () => {
    it('PostgreSQL stores the same defaults', async () => {
        const columns = (
            [
                ['uuid', 'uuidv7()'],
                ['text', 'SESSION_USER'],
                ['text', 'CURRENT_SCHEMA'],
                ['time', 'LOCALTIME(0)'],
                ['timestamp', "timezone('utc'::text, now())"],
                ['timestamp', "(now() AT TIME ZONE 'utc'::text)"],
                ['timestamptz', "(now() + '7 days'::interval)"],
                ['date', "(CURRENT_DATE - '1 day'::interval)::date"],
                ['date', "'2024-01-01'::date + 1"],
                ['boolean', '(1 IS NOT NULL)'],
                ['boolean', '(NOT false)'],
                ['integer', '(1 + 2) * 3'],
                ['integer', '(floor(random() * 10))::integer'],
                ['integer', 'CASE WHEN true THEN 1 ELSE 2 END'],
                ['text', "E'a\\nb'"],
                ['text', 'substr(md5((random())::text), 1, 8)'],
                ['text', "(ARRAY['a'::text, 'b'::text])[1]"],
                ['text[]', "ARRAY['a'::text, 'b'::text]"],
                ['jsonb', '\'{"a": 1}\'::jsonb'],
                ['interval', "INTERVAL '1 day'"],
                ['bit', "B'1'"],
            ] as const
        ).map(([type, value], i) => ({
            name: `c${i}`,
            type,
            default: value,
        }));
        const { sql, warnings } = exportSQL(
            tinyDiagram(D.POSTGRESQL, columns),
            D.POSTGRESQL
        );
        expect(warnings).toEqual([]);

        const db = await PGlite.create();
        const stored = async () => {
            const { rows } = await db.query<{ name: string; value: string }>(
                `SELECT attname AS name, pg_get_expr(adbin, adrelid) AS value
                 FROM pg_attrdef JOIN pg_attribute
                   ON attrelid = adrelid AND attnum = adnum
                 WHERE adrelid = 't'::regclass ORDER BY adnum`
            );
            await db.exec('DROP TABLE t');
            return rows;
        };
        await db.exec(
            `CREATE TABLE t (${columns
                .map((c) => `${c.name} ${c.type} DEFAULT ${c.default}`)
                .join(', ')})`
        );
        const original = await stored();
        expect(original).toHaveLength(columns.length);
        await db.exec(sql);
        expect(await stored()).toEqual(original);
        await db.close();
    });

    it('SQLite stores the same defaults', () => {
        const columns = (
            [
                ['integer', '(NOT 0)'],
                ['integer', '(1 + 2) * 3'],
                ['integer', '0x10'],
                ['integer', '-1'],
                ['integer', '(length(lower(hex(randomblob(16)))))'],
                ['text', "(printf('%05d', 7))"],
                ['text', "(coalesce(NULL, 'z'))"],
                ['text', "(date('2024-01-01', '+1 day'))"],
                ['text', '"dq"'],
                ['blob', "x'4142'"],
            ] as const
        ).map(([type, value], i) => ({
            name: `c${i}`,
            type,
            default: value,
        }));
        const insert = (sql: string) => {
            const db = new DatabaseSync(':memory:');
            db.exec(sql);
            db.exec('INSERT INTO t DEFAULT VALUES');
            const row = db.prepare('SELECT * FROM t').get();
            db.close();
            return JSON.stringify(row);
        };
        const original = `CREATE TABLE t (${columns
            .map(({ name, type, default: value }) =>
                value === '(1 + 2) * 3'
                    ? `${name} ${type} DEFAULT ((1 + 2) * 3)`
                    : `${name} ${type} DEFAULT ${value}`
            )
            .join(', ')})`;
        const { sql } = exportSQL(tinyDiagram(D.SQLITE, columns), D.SQLITE);
        expect(insert(sql)).toBe(insert(original));
    });

    // Compared with information_schema.columns of MySQL 9.7
    it.each([
        ['datetime(3)', 'CURRENT_TIMESTAMP(3)', 'CURRENT_TIMESTAMP(3)'],
        ['datetime', '(utc_timestamp())', '(utc_timestamp())'],
        ['varchar', 'now()', '(now())'],
        ['varchar', "(replace(uuid(),'-',''))", "(replace(uuid(),'-',''))"],
        ['date', '(curdate() + interval 1 year)', undefined],
        ['int', '(1 + 2) * 3', '((1 + 2) * 3)'],
        ['bit', "b'0'", "b'0'"],
        ['binary', '0x4142', '0x4142'],
        ['text', "(_utf8mb4'abc')", "(_utf8mb4'abc')"],
        ['json', '(json_object())', '(json_object())'],
    ])('MySQL %s: %s', (type, value, expected = value) => {
        expect(exportDefault(D.MYSQL, type, value)).toBe(expected);
    });

    it.each([
        ['uniqueidentifier', '(newsequentialid())', 'newsequentialid()'],
        ['datetime2', '(sysdatetimeoffset())', 'sysdatetimeoffset()'],
        ['date', '(dateadd(day,(7),getdate()))', 'dateadd(day,(7),getdate())'],
        ['int', '((1)+(2))', '((1)+(2))'],
    ])('SQL Server %s: %s', (type, value, expected) => {
        expect(exportDefault(D.SQL_SERVER, type, value)).toBe(expected);
    });
});
