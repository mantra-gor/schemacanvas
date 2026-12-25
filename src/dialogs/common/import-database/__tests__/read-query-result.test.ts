import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DatabaseType } from '@/lib/domain/database-type';
import { importMetadataScripts } from '@/lib/data/import-metadata/scripts/scripts';
import {
    formatQueryResult,
    QueryResultError,
    readQueryResult,
    type QueryResultProblem,
} from '../read-query-result';

const {
    POSTGRESQL,
    COCKROACHDB,
    MYSQL,
    MARIADB,
    SQLITE,
    CLICKHOUSE,
    ORACLE,
    SQL_SERVER,
    SNOWFLAKE,
    BIGQUERY,
} = DatabaseType;

const lists = { views: [], pk_info: [], fk_info: [], indexes: [] };
const makeColumns = (...types: string[]) =>
    types.map((type, index) => ({
        schema: 'shop',
        table: 'users',
        name: `c${index}`,
        type,
        ordinal_position: index,
        nullable: true,
    }));
const tables = [{ schema: 'shop', table: 'users' }];

const postgres = {
    database_name: 'shop',
    tables,
    columns: makeColumns('integer', 'character varying(255)'),
    ...lists,
    check_constraints: [],
    custom_types: [],
};
const mysql = {
    database_name: 'shop',
    quote: '"',
    tables,
    columns: makeColumns('int unsigned', 'varchar(255)'),
    ...lists,
};
const sqlite = {
    tables: JSON.stringify([
        { table: 'users', sql: 'CREATE TABLE users (id INTEGER PRIMARY KEY)' },
    ]),
    views: '[]',
};
const clickhouse = {
    database_name: 'shop',
    quote: '"',
    tables: [
        {
            schema: 'shop',
            table: 'logs',
            sql: 'CREATE TABLE shop.logs (`line` String) ENGINE = Log',
        },
    ],
};
const fixture = (name: string): unknown =>
    JSON.parse(
        readFileSync(
            `src/lib/data/import-metadata/__tests__/fixtures/${name}.json`,
            'utf8'
        )
    );

const RESULTS: [DatabaseType, unknown][] = [
    [POSTGRESQL, postgres],
    [MYSQL, mysql],
    [SQLITE, sqlite],
    [CLICKHOUSE, clickhouse],
    [ORACLE, fixture('dbms-metadata.oracle')],
    [SQL_SERVER, fixture('ssms.sql_server')],
    [SNOWFLAKE, fixture('get-ddl.snowflake')],
    [BIGQUERY, fixture('ddl.bigquery')],
];

const problemOf = (
    text: string,
    databaseType: DatabaseType = POSTGRESQL
): QueryResultProblem | undefined => {
    try {
        readQueryResult(text, databaseType);
        return undefined;
    } catch (error) {
        expect(error).toBeInstanceOf(QueryResultError);
        return (error as QueryResultError).problem;
    }
};

describe('readQueryResult', () => {
    it.each(RESULTS)('reads the result of %s', (databaseType, result) => {
        const metadata = readQueryResult(JSON.stringify(result), databaseType);
        expect(metadata.tables.length).toBeGreaterThan(0);
    });

    it('accepts a result from a database of the same family', () => {
        expect(problemOf(JSON.stringify(postgres), COCKROACHDB)).toBe(
            undefined
        );
        expect(problemOf(JSON.stringify(mysql), MARIADB)).toBe(undefined);
    });

    it.each(RESULTS)(
        'names %s when another database is selected',
        (databaseType, result) => {
            const others = Object.values(DatabaseType).filter(
                (type) =>
                    ![databaseType, COCKROACHDB, MARIADB].includes(type) &&
                    type !== DatabaseType.GENERIC
            );
            others.forEach((other) => {
                const problem = problemOf(JSON.stringify(result), other);
                expect(problem).toMatchObject({ reason: 'other_database' });
                expect(problem).toHaveProperty('found');
                expect((problem as { found: DatabaseType[] }).found).toContain(
                    databaseType
                );
            });
        }
    );

    it('does not guess when a result has no marks', () => {
        const plain = {
            ...postgres,
            custom_types: undefined,
            check_constraints: undefined,
        };
        expect(problemOf(JSON.stringify(plain), ORACLE)).toBe(undefined);
    });

    describe('cut off', () => {
        const text = JSON.stringify({
            ...postgres,
            comment: 'a "quoted" text, [with] {all} kinds of \\ characters',
        });

        it('is noticed wherever the text ends', () => {
            for (let end = 1; end < text.length; end++) {
                expect(problemOf(text.slice(0, end))).toEqual({
                    reason: 'cut_off',
                });
            }
        });

        it.each([
            ['with line breaks', JSON.stringify(postgres, null, 4)],
            [
                'below its column name',
                `metadata_json_to_import\n--------\n${text}`,
            ],
            ['in a cell of a CSV file', `"${text.replace(/"/g, '""')}"`],
            [
                'printed by mysql',
                `metadata_json_to_import\n${text.replace(/\\/g, '\\\\')}`,
            ],
            [
                'inside other JSON',
                JSON.stringify([{ metadata_json_to_import: text }]),
            ],
        ])('is noticed in a result %s', (_, content) => {
            expect(problemOf(content)).toBe(undefined);
            expect(problemOf(content.slice(0, -150))).toEqual({
                reason: 'cut_off',
            });
        });

        it('is noticed at once in a big result', () => {
            const big = JSON.stringify({
                ...postgres,
                columns: Array.from({ length: 12000 }, (_, index) => ({
                    ...postgres.columns[0],
                    name: `column_${index}`,
                    default: "'x'::text",
                })),
            });
            const start = performance.now();
            expect(problemOf(big.slice(0, -500))?.reason).toBe('cut_off');
            expect(performance.now() - start).toBeLessThan(500);
        });
    });

    it.each([
        ['of the query', JSON.stringify({ ...postgres, tables: [] })],
        ['with empty brackets', '[]'],
        ['without a database in MariaDB', 'NULL'],
        ['printed by a client', 'metadata_json_to_import\n(null)\n(1 row)'],
    ])('tells that there are no tables in a result %s', (_, text) => {
        expect(problemOf(text)).toEqual({ reason: 'no_tables' });
    });

    it.each(Object.entries(importMetadataScripts).slice(1))(
        'recognises the query of %s itself',
        (databaseType, getQuery) => {
            expect(problemOf(getQuery(), databaseType as DatabaseType)).toEqual(
                { reason: 'is_query' }
            );
        }
    );

    it('recognises what belongs to another method', () => {
        expect(problemOf('CREATE TABLE users (id int);')).toEqual({
            reason: 'other_method',
            method: 'ddl',
        });
        expect(problemOf('Table users {\n  id int [pk]\n}')).toEqual({
            reason: 'other_method',
            method: 'dbml',
        });
        for (const tables of [[], [{ id: '1', name: 'users', fields: [] }]]) {
            expect(
                problemOf(
                    JSON.stringify({
                        id: '0',
                        name: 'Shop',
                        databaseType: 'postgresql',
                        tables,
                    })
                )
            ).toEqual({ reason: 'other_method', method: 'json' });
        }
    });

    it('says what is wrong with other text', () => {
        expect(problemOf('hello')).toMatchObject({
            reason: 'not_a_result',
            detail: expect.stringMatching(/^Invalid JSON/),
        });
        expect(problemOf('{"tables": [}, "views": []}')).toMatchObject({
            reason: 'not_a_result',
            detail: expect.stringContaining("Unexpected token '}'"),
        });
        expect(problemOf('{"users": []}')).toMatchObject({
            reason: 'not_a_result',
            detail: expect.stringContaining('tables'),
        });
    });
});

describe('formatQueryResult', () => {
    it('gives every value a line of its own', () => {
        const formatted = formatQueryResult(JSON.stringify(sqlite))!;
        expect(formatted.split('\n').length).toBeGreaterThan(5);
        expect(JSON.parse(formatted)).toEqual({
            tables: JSON.parse(sqlite.tables),
            views: [],
        });
        expect(readQueryResult(formatted, SQLITE)).toEqual(
            readQueryResult(JSON.stringify(sqlite), SQLITE)
        );
    });

    it('takes the result out of what a client printed', () => {
        const text = JSON.stringify(postgres);
        const expected = JSON.stringify(postgres, null, 2);
        expect(formatQueryResult(`"${text.replace(/"/g, '""')}"`)).toBe(
            expected
        );
        expect(
            formatQueryResult(`[{"metadata_json_to_import": ${text}}]`)
        ).toBe(expected);
    });

    it('leaves alone what it cannot read', () => {
        expect(formatQueryResult('SELECT 1')).toBe(undefined);
        expect(formatQueryResult('{"tables": [')).toBe(undefined);
    });
});
