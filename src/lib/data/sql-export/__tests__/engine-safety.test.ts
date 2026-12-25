// @vitest-environment node
/**
 * Names, comments, defaults, types and CHECK expressions come from the user
 * or from imported files. None of them may end a literal, a quoted name or
 * a comment and add statements of their own.
 */
import { describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { PGlite } from '@electric-sql/pglite';
import { DatabaseType as D } from '@/lib/domain/database-type';
import { exportSQL } from '../export-sql-script';
import { tinyDiagram } from './fixtures/tiny-diagram';
import { splitStatements, stripLiteralsAndComments } from './helpers';

const HOSTILE = [
    `evil"; DROP TABLE x; --`,
    'evil`; DROP TABLE x; --',
    'evil]; DROP TABLE x; --',
    "evil'; DROP TABLE x; --",
    'evil */ DROP TABLE x; /*',
    'evil\nDROP TABLE x;\n--',
    'evil\\',
];

/** Names lose line breaks (a warning says so); literals keep them. */
const asName = (text: string) => text.replace(/\n/g, '');

const hostileDiagram = (source: D, text: string) =>
    tinyDiagram(
        source,
        [
            { name: 'id', type: 'int', primaryKey: true, comments: text },
            {
                name: text,
                type: 'varchar',
                length: '50',
                default: `'${text.replace(/'/g, "''")}'`,
                comments: text,
            },
        ],
        { name: text, comments: text }
    );

describe('hostile text stays inside literals, names and comments', () => {
    for (const target of Object.values(D)) {
        it.each(HOSTILE)(`${target}: %j`, (text) => {
            const { sql } = exportSQL(
                hostileDiagram(D.POSTGRESQL, text),
                target
            );
            expect(stripLiteralsAndComments(sql, target)).not.toMatch(/DROP/i);
            for (const statement of splitStatements(sql, target)) {
                expect(statement).not.toMatch(/^DROP/i);
            }
        });
    }

    it.each(HOSTILE)('PostgreSQL stores %j exactly', async (text) => {
        const db = await PGlite.create();
        try {
            await db.exec(
                exportSQL(hostileDiagram(D.POSTGRESQL, text), D.POSTGRESQL).sql
            );
            const result = await db.query<{
                table_name: string;
                column_name: string;
                column_default: string;
                table_comment: string;
                column_comment: string;
            }>(
                `SELECT c.table_name, c.column_name, c.column_default,
                        obj_description(('"' || replace(c.table_name, '"', '""') || '"')::regclass) AS table_comment,
                        col_description(('"' || replace(c.table_name, '"', '""') || '"')::regclass, c.ordinal_position::int) AS column_comment
                 FROM information_schema.columns c
                 WHERE c.table_schema = 'public' AND c.ordinal_position = 2`
            );
            expect(result.rows).toHaveLength(1);
            const row = result.rows[0];
            expect(row.table_name).toBe(asName(text));
            expect(row.column_name).toBe(asName(text));
            expect(row.table_comment).toBe(text);
            expect(row.column_comment).toBe(text);
            const value = await db.query<{ v: string }>(
                `SELECT ${row.column_default} AS v`
            );
            expect(value.rows[0].v).toBe(text);
        } finally {
            await db.close();
        }
    });

    it.each(HOSTILE)('SQLite stores %j exactly', (text) => {
        const db = new DatabaseSync(':memory:');
        try {
            db.exec(
                exportSQL(hostileDiagram(D.POSTGRESQL, text), D.SQLITE).sql
            );
            const tables = db
                .prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`)
                .all()
                .map((row) => row.name);
            expect(tables).toEqual([asName(text)]);
            const table = `"${asName(text).replace(/"/g, '""')}"`;
            db.exec(`INSERT INTO ${table} (id) VALUES (1)`);
            const row = db.prepare(`SELECT * FROM ${table}`).get() as Record<
                string,
                unknown
            >;
            expect(row[asName(text)]).toBe(text);
        } finally {
            db.close();
        }
    });
});

it('a renamed name is reported on one line', () => {
    const text = 'evil\nname';
    const { warnings } = exportSQL(
        hostileDiagram(D.POSTGRESQL, text),
        D.POSTGRESQL
    );
    expect(warnings).toContain('Table renamed to evilname: evil\\nname.');
    expect(warnings).toContain(
        'Column renamed to evilname: evil\\nname.evil\\nname.'
    );
});

describe('unsafe expressions are left out with a warning', () => {
    it.each(Object.values(D))(
        '%s: default with a second statement',
        (target) => {
            const { sql, warnings } = exportSQL(
                tinyDiagram(D.MYSQL, [
                    { name: 'c', type: 'int', default: '0); DROP TABLE x; --' },
                ]),
                target
            );
            expect(stripLiteralsAndComments(sql, target)).not.toMatch(/DROP/);
            expect(warnings.join('\n')).toMatch(
                /Default value not exported.*: t\.c\.$/
            );
        }
    );

    it.each(Object.values(D))(
        '%s: type name with a second statement',
        (target) => {
            const { sql, warnings } = exportSQL(
                tinyDiagram(target, [
                    { name: 'c', type: 'int); DROP TABLE x; --' },
                ]),
                target
            );
            expect(stripLiteralsAndComments(sql, target)).not.toMatch(/DROP/);
            expect(warnings.join('\n')).toContain('t.c');
        }
    );

    it.each(Object.values(D))('%s: CHECK with a second statement', (target) => {
        const { sql, warnings } = exportSQL(
            tinyDiagram(D.POSTGRESQL, [{ name: 'c', type: 'int' }], {
                checkConstraints: [
                    {
                        id: 'k',
                        expression: 'c > 0); DROP TABLE x; --',
                        createdAt: 0,
                    },
                ],
            }),
            target
        );
        expect(stripLiteralsAndComments(sql, target)).not.toMatch(/DROP/);
        expect(warnings.join('\n')).toContain('t');
    });
});
