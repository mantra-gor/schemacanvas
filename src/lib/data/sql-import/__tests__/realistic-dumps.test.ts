// @vitest-environment node
/**
 * Scripts as the usual tools write them: pg_dump, mysqldump, phpMyAdmin,
 * SQL Server Management Studio, Oracle's DBMS_METADATA, Prisma, CockroachDB,
 * Snowflake's GET_DDL and BigQuery's INFORMATION_SCHEMA. Each is imported,
 * exported again and, where an engine is available, run. The golden files
 * show the diagram, the warnings and the export; review a change of them like
 * a change of code.
 */
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { citext } from '@electric-sql/pglite/contrib/citext';
import { describe, expect, it } from 'vitest';
import { DatabaseType } from '@/lib/domain/database-type';
import { exportSQL } from '@/lib/data/sql-export/export-sql-script';
import { importScript } from './describe-diagram';

const dumps: [name: string, databaseType: DatabaseType][] = [
    ['pg-dump', DatabaseType.POSTGRESQL],
    ['mysqldump', DatabaseType.MYSQL],
    ['phpmyadmin', DatabaseType.MARIADB],
    ['ssms', DatabaseType.SQL_SERVER],
    ['dbms-metadata', DatabaseType.ORACLE],
    ['prisma', DatabaseType.SQLITE],
    ['show-create', DatabaseType.COCKROACHDB],
    ['get-ddl', DatabaseType.SNOWFLAKE],
    ['ddl', DatabaseType.BIGQUERY],
];

const run: Partial<Record<DatabaseType, (sql: string) => Promise<void>>> = {
    [DatabaseType.POSTGRESQL]: async (sql) => {
        const db = await PGlite.create({ extensions: { citext } });
        try {
            await db.exec(sql);
        } finally {
            await db.close();
        }
    },
    [DatabaseType.SQLITE]: async (sql) => {
        const db = new DatabaseSync(':memory:');
        try {
            db.exec(sql);
        } finally {
            db.close();
        }
    },
};

// Views are the one thing an export leaves out
const withoutViews = (sql: string) => sql.replace(/^-- Views not .*\n+/m, '');

describe.each(dumps)('%s (%s)', (name, databaseType) => {
    const file = `./fixtures/${name}.${databaseType}.sql`;
    const script = readFileSync(
        fileURLToPath(new URL(file, import.meta.url)),
        'utf8'
    );

    it('becomes the diagram and the script of the golden file', async () => {
        const { diagram, lines, warnings } = await importScript(
            script,
            databaseType
        );
        const exported = exportSQL(diagram, databaseType);
        const golden = [
            ...lines,
            '',
            '-- import warnings',
            ...warnings,
            '',
            '-- export',
            exported.sql,
            '-- export warnings',
            ...exported.warnings,
            '',
        ].join('\n');
        await expect(golden).toMatchFileSnapshot(
            `./__goldens__/${name}.${databaseType}.txt`
        );
    });

    it('is the same script after another import and export', async () => {
        const first = await importScript(script, databaseType);
        const { sql } = exportSQL(first.diagram, databaseType);
        await run[databaseType]?.(sql);

        const second = await importScript(sql, databaseType);
        expect(second.warnings).toEqual([]);
        expect(exportSQL(second.diagram, databaseType).sql).toBe(
            withoutViews(sql)
        );
    });
});
