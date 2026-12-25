/**
 * Golden files for the dialects that no local engine or parser can check
 * (Oracle, ClickHouse, BigQuery, Snowflake). Each golden was read line by
 * line against the vendor's CREATE TABLE grammar before it was committed;
 * a change to one is a change in output that needs the same review.
 */
import { describe, expect, it } from 'vitest';
import { DatabaseType } from '@/lib/domain/database-type';
import { exportSQL } from '../export-sql-script';
import { buildRichDiagram } from './fixtures/rich-diagram';

const GOLDEN_TARGETS = [
    DatabaseType.ORACLE,
    DatabaseType.CLICKHOUSE,
    DatabaseType.BIGQUERY,
    DatabaseType.SNOWFLAKE,
];

const render = (source: DatabaseType, target: DatabaseType) => {
    const { sql, warnings } = exportSQL(buildRichDiagram(source), target);
    return `${sql}\n-- Warnings returned to the app:\n${warnings
        .map((w) => `-- ${w.replace(/\n/g, ' ')}`)
        .join('\n')}\n`;
};

describe('golden scripts', () => {
    for (const target of GOLDEN_TARGETS) {
        it(`postgresql -> ${target}`, async () => {
            await expect(
                render(DatabaseType.POSTGRESQL, target)
            ).toMatchFileSnapshot(`./__goldens__/postgresql-to-${target}.sql`);
        });
        it(`${target} -> ${target}`, async () => {
            await expect(render(target, target)).toMatchFileSnapshot(
                `./__goldens__/${target}-to-${target}.sql`
            );
        });
    }
});
