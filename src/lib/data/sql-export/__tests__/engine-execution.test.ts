// @vitest-environment node
/**
 * Runs exported scripts on real engines: PostgreSQL (PGlite, PostgreSQL
 * compiled to WebAssembly) and SQLite (node:sqlite). Each script is
 * executed as a whole, then rows are written to check that keys, defaults,
 * CHECK constraints and ON DELETE CASCADE behave as designed.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { PGlite } from '@electric-sql/pglite';
import { DatabaseType } from '@/lib/domain/database-type';
import { exportSQL } from '../export-sql-script';
import { ALL_DIALECTS, buildRichDiagram } from './fixtures/rich-diagram';

describe('PostgreSQL output runs on PostgreSQL (PGlite)', () => {
    let db: PGlite;
    beforeAll(async () => {
        db = await PGlite.create();
    });
    afterAll(async () => {
        await db.close();
    });

    const reset = () =>
        db.exec(
            'DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS sales CASCADE; CREATE SCHEMA public;'
        );

    const count = async (table: string) => {
        const result = await db.query<{ n: number }>(
            `SELECT count(*)::int AS n FROM ${table}`
        );
        return result.rows[0].n;
    };

    for (const source of ALL_DIALECTS) {
        it(`${source} -> postgresql`, async () => {
            await reset();
            const { sql } = exportSQL(
                buildRichDiagram(source),
                DatabaseType.POSTGRESQL
            );
            await db.exec(sql);

            const schema = source === DatabaseType.SQLITE ? '' : 'sales.';
            const tables = await db.query<{ table_name: string }>(
                `SELECT table_schema || '.' || table_name AS table_name
                 FROM information_schema.tables
                 WHERE table_schema IN ('public', 'sales')
                 ORDER BY 1`
            );
            expect(tables.rows.map((r) => r.table_name)).toEqual(
                (schema
                    ? [
                          'public.department',
                          'public.tag',
                          'public.user',
                          'public.user_tag',
                          'sales.order',
                          'sales.order item',
                      ]
                    : [
                          'public.department',
                          'public.order',
                          'public.order item',
                          'public.tag',
                          'public.user',
                          'public.user_tag',
                      ]
                ).sort()
            );
            const fks = await db.query<{ n: number }>(
                `SELECT count(*)::int AS n FROM information_schema.table_constraints
                 WHERE constraint_type = 'FOREIGN KEY'`
            );
            expect(fks.rows[0].n).toBe(7);

            await db.exec(
                `INSERT INTO department (id, name) VALUES (1, 'R&D')`
            );
            const inserted = await db.query<{
                id: number;
                status: string;
                is_admin: unknown;
            }>(
                `INSERT INTO "user" ("e-mail", "full name", department_id)
                 VALUES ('a@example.com', 'Ada', 1)
                 RETURNING id, status::text AS status, is_admin`
            );
            const user = inserted.rows[0];
            expect(user.status).toBe('active');
            expect([false, 0, '0']).toContain(user.is_admin);
            await db.exec(
                `INSERT INTO ${schema}"order" (tenant_id, id, user_id) VALUES (1, 10, ${user.id});
                 INSERT INTO ${schema}"order item" (tenant_id, order_id, line) VALUES (1, 10, 1);
                 INSERT INTO tag (id, label) VALUES (1, 'x');
                 INSERT INTO user_tag (user_id, tag_id) VALUES (${user.id}, 1);`
            );
            // CHECK constraint
            await expect(
                db.exec(
                    `INSERT INTO ${schema}"order item" (tenant_id, order_id, line, qty) VALUES (1, 10, 2, 0)`
                )
            ).rejects.toThrow();
            // foreign key
            await expect(
                db.exec(
                    `INSERT INTO ${schema}"order item" (tenant_id, order_id, line) VALUES (9, 9, 1)`
                )
            ).rejects.toThrow();
            // ON DELETE CASCADE through the composite key
            await db.exec(`DELETE FROM user_tag; DELETE FROM "user";`);
            expect(await count(`${schema}"order"`)).toBe(0);
            expect(await count(`${schema}"order item"`)).toBe(0);
        });
    }

    it('CockroachDB output also runs on PostgreSQL (compatibility smoke test only)', async () => {
        await reset();
        const { sql } = exportSQL(
            buildRichDiagram(DatabaseType.POSTGRESQL),
            DatabaseType.COCKROACHDB
        );
        await db.exec(sql);
        expect(await count('"user"')).toBe(0);
    });
});

describe('SQLite output runs on SQLite (node:sqlite)', () => {
    for (const source of ALL_DIALECTS) {
        it(`${source} -> sqlite`, () => {
            const { sql } = exportSQL(
                buildRichDiagram(source),
                DatabaseType.SQLITE
            );
            const db = new DatabaseSync(':memory:');
            try {
                db.exec(sql);
                const tables = db
                    .prepare(
                        `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`
                    )
                    .all()
                    .map((row) => row.name);
                expect(tables).toEqual([
                    'department',
                    'order',
                    'order item',
                    'tag',
                    'user',
                    'user_tag',
                ]);
                const fkCount = (
                    [
                        'user',
                        'department',
                        'order',
                        'order item',
                        'user_tag',
                    ] as const
                ).reduce(
                    (sum, table) =>
                        sum +
                        new Set(
                            db
                                .prepare(
                                    `SELECT id FROM pragma_foreign_key_list(?)`
                                )
                                .all(table)
                                .map((row) => row.id)
                        ).size,
                    0
                );
                expect(fkCount).toBe(7);

                db.exec(`INSERT INTO department (id, name) VALUES (1, 'R&D')`);
                const user = db
                    .prepare(
                        `INSERT INTO "user" ("e-mail", "full name", department_id)
                         VALUES ('a@example.com', 'Ada', 1)
                         RETURNING id, status, is_admin`
                    )
                    .get() as { id: number; status: string; is_admin: number };
                expect(user.id).toBe(1);
                expect(user.status).toBe('active');
                expect(user.is_admin).toBe(0);
                db.exec(
                    `INSERT INTO "order" (tenant_id, id, user_id) VALUES (1, 10, 1);
                     INSERT INTO "order item" (tenant_id, order_id, line) VALUES (1, 10, 1);
                     INSERT INTO tag (id, label) VALUES (1, 'x');
                     INSERT INTO user_tag (user_id, tag_id) VALUES (1, 1);`
                );
                expect(() =>
                    db.exec(
                        `INSERT INTO "user" ("e-mail", status) VALUES ('b@example.com', 'nope')`
                    )
                ).toThrow(/CHECK/);
                expect(() =>
                    db.exec(
                        `INSERT INTO "order item" (tenant_id, order_id, line) VALUES (9, 9, 1)`
                    )
                ).toThrow(/FOREIGN KEY/);
                db.exec(`DELETE FROM user_tag; DELETE FROM "user";`);
                const left = db
                    .prepare(`SELECT count(*) AS n FROM "order item"`)
                    .get() as { n: number };
                expect(left.n).toBe(0);
            } finally {
                db.close();
            }
        });
    }
});
