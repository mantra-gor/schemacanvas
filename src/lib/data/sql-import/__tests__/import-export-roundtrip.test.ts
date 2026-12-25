// @vitest-environment node
/**
 * Imports DDL, exports it for the same dialect, runs the export on a real
 * engine (PGlite / node:sqlite) and imports it again: the structure must
 * survive the trip.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { PGlite } from '@electric-sql/pglite';
import { DatabaseType } from '@/lib/domain/database-type';
import type { Diagram } from '@/lib/domain/diagram';
import { exportSQL } from '@/lib/data/sql-export/export-sql-script';
import { sqlImportToDiagram } from '../index';

/** Order-independent summary of what a schema means */
const summarize = (diagram: Diagram) => {
    const tables = diagram.tables ?? [];
    const byId = new Map(tables.map((table) => [table.id, table]));
    const fieldName = (tableId: string, fieldId: string) =>
        byId.get(tableId)!.fields.find((field) => field.id === fieldId)!.name;

    return {
        tables: tables
            .map((table) => ({
                name: table.name,
                isView: table.isView,
                fields: table.fields.map((field) => ({
                    name: field.name,
                    type: field.type.id,
                    nullable: field.nullable,
                    primaryKey: field.primaryKey,
                    length: field.characterMaximumLength ?? undefined,
                })),
                uniqueIndexes: table.indexes
                    .filter((index) => index.unique && !index.isPrimaryKey)
                    .map((index) =>
                        index.fieldIds
                            .map((id) => fieldName(table.id, id))
                            .join(',')
                    )
                    .sort(),
            }))
            .sort((a, b) => a.name.localeCompare(b.name)),
        relationships: (diagram.relationships ?? [])
            .map(
                (rel) =>
                    `${byId.get(rel.sourceTableId)!.name}.${fieldName(rel.sourceTableId, rel.sourceFieldId)} -> ${byId.get(rel.targetTableId)!.name}.${fieldName(rel.targetTableId, rel.targetFieldId)} delete=${rel.onDelete ?? ''} update=${rel.onUpdate ?? ''}`
            )
            .sort(),
        compositeNames: new Set(
            (diagram.relationships ?? []).map((rel) => rel.name)
        ).size,
    };
};

const roundTrip = async (sql: string, databaseType: DatabaseType) => {
    const imported = await sqlImportToDiagram({
        sqlContent: sql,
        sourceDatabaseType: databaseType,
        targetDatabaseType: databaseType,
    });
    const exported = exportSQL(imported, databaseType).sql;
    const reimported = await sqlImportToDiagram({
        sqlContent: exported,
        sourceDatabaseType: databaseType,
        targetDatabaseType: databaseType,
    });
    return { imported, exported, reimported };
};

const postgresDDL = `
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    name TEXT
);
CREATE TABLE regions (
    region VARCHAR(10) NOT NULL,
    code VARCHAR(10) NOT NULL,
    PRIMARY KEY (region, code)
);
CREATE TABLE orders (
    id BIGINT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    region VARCHAR(10),
    code VARCHAR(10),
    total NUMERIC(12, 2) DEFAULT 0,
    CONSTRAINT fk_region FOREIGN KEY (region, code)
        REFERENCES regions (region, code) ON UPDATE CASCADE ON DELETE SET NULL
);
`;

const sqliteDDL = `
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE
);
CREATE TABLE regions (
    region TEXT NOT NULL,
    code TEXT NOT NULL,
    PRIMARY KEY (region, code)
);
CREATE TABLE orders (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    region TEXT,
    code TEXT,
    CONSTRAINT fk_region FOREIGN KEY (region, code)
        REFERENCES regions (region, code) ON DELETE SET NULL
);
`;

describe('PostgreSQL import -> export -> PGlite -> import', () => {
    let db: PGlite;
    beforeAll(async () => {
        db = await PGlite.create();
    });
    afterAll(async () => {
        await db.close();
    });

    it('keeps tables, keys and referential actions', async () => {
        await db.exec(postgresDDL);
        const { imported, exported, reimported } = await roundTrip(
            postgresDDL,
            DatabaseType.POSTGRESQL
        );
        await db.exec(
            'DROP SCHEMA public CASCADE; CREATE SCHEMA public;' + exported
        );

        const fks = await db.query<{ name: string; del: string; upd: string }>(
            `SELECT tc.constraint_name AS name, rc.delete_rule AS del, rc.update_rule AS upd
             FROM information_schema.table_constraints tc
             JOIN information_schema.referential_constraints rc
               ON rc.constraint_name = tc.constraint_name
             WHERE tc.constraint_type = 'FOREIGN KEY' ORDER BY 1`
        );
        expect(fks.rows.map((row) => [row.del, row.upd]).sort()).toEqual([
            ['CASCADE', 'NO ACTION'],
            ['SET NULL', 'CASCADE'],
        ]);
        expect(fks.rows.map((row) => row.name)).toContain('fk_region');

        expect(summarize(reimported)).toEqual(summarize(imported));
        expect(summarize(imported).relationships).toEqual([
            'regions.code -> orders.code delete=set null update=cascade',
            'regions.region -> orders.region delete=set null update=cascade',
            'users.id -> orders.user_id delete=cascade update=',
        ]);
    });
});

describe('SQLite import -> export -> node:sqlite -> import', () => {
    it('keeps tables, keys and referential actions', async () => {
        const { imported, exported, reimported } = await roundTrip(
            sqliteDDL,
            DatabaseType.SQLITE
        );
        const db = new DatabaseSync(':memory:');
        try {
            db.exec('PRAGMA foreign_keys = ON;');
            db.exec(exported);
            const fks = db
                .prepare(
                    `SELECT "table" AS target, "from" AS source, on_delete AS del
                     FROM pragma_foreign_key_list('orders') ORDER BY seq, "from"`
                )
                .all();
            expect(fks).toEqual(
                expect.arrayContaining([
                    { target: 'users', source: 'user_id', del: 'CASCADE' },
                    { target: 'regions', source: 'region', del: 'SET NULL' },
                    { target: 'regions', source: 'code', del: 'SET NULL' },
                ])
            );
        } finally {
            db.close();
        }
        expect(summarize(reimported)).toEqual(summarize(imported));
        expect(summarize(imported).compositeNames).toBe(2);
    });
});
