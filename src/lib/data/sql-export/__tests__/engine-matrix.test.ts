import { describe, expect, it } from 'vitest';
import { DatabaseType } from '@/lib/domain/database-type';
import { exportSQL } from '../export-sql-script';
import { quoteIdentifier } from '../engine/identifiers';
import { ALL_DIALECTS, buildRichDiagram } from './fixtures/rich-diagram';
import { FOREIGN_TO_TARGET, stripLiteralsAndComments } from './helpers';

const TABLES = ['user', 'department', 'order', 'order item', 'tag'];
const COLUMNS = [
    'e-mail',
    'full name',
    'status',
    'is_admin',
    'created_at',
    'balance',
    'profile',
    'external_id',
    'manager_id',
    'department_id',
    'head_user_id',
    'tenant_id',
    'user_id',
    'note',
    'total',
    'order_id',
    'line',
    'qty',
    'label',
];

describe('export matrix: every source to every target', () => {
    for (const source of ALL_DIALECTS) {
        for (const target of ALL_DIALECTS) {
            it(`${source} -> ${target}`, () => {
                const diagram = buildRichDiagram(source);
                const { sql, warnings } = exportSQL(diagram, target);

                // every table and column of the diagram is in the script
                for (const name of [...TABLES, ...COLUMNS]) {
                    expect(sql).toContain(quoteIdentifier(target, name));
                }
                // the many-to-many relationship became a junction table
                expect(sql).toContain(quoteIdentifier(target, 'user_tag'));

                const code = stripLiteralsAndComments(sql, target);
                if (source !== target) {
                    const foreign = code.match(FOREIGN_TO_TARGET[target]);
                    expect(foreign?.[0] ?? null).toBeNull();
                    expect(sql).toMatch(/^-- .+ to .+ conversion\n/);
                }
                // statement order: tables, then foreign keys
                const firstFk = code.search(/ALTER TABLE .* FOREIGN KEY/);
                if (firstFk !== -1) {
                    expect(code.lastIndexOf('CREATE TABLE')).toBeLessThan(
                        firstFk
                    );
                }

                // every warning names what it is about
                for (const warning of warnings) {
                    expect(warning).toMatch(/: .+\.$/);
                }
                // keys and the columns that reference them get one type
                expect(warnings.join('\n')).not.toContain(
                    'Foreign key column type differs'
                );
                expect(warnings.join('\n')).toContain('active_users');
                expect(warnings.join('\n')).toContain('junction table');
            });
        }
    }
});

describe('foreign keys per target', () => {
    const fkTargets = ALL_DIALECTS.filter((t) => t !== DatabaseType.CLICKHOUSE);
    for (const target of fkTargets) {
        it(`${target} keeps the composite foreign key as one constraint`, () => {
            const { sql } = exportSQL(
                buildRichDiagram(DatabaseType.POSTGRESQL),
                target
            );
            const q = (name: string) => quoteIdentifier(target, name);
            expect(sql).toContain(
                `FOREIGN KEY(${q('tenant_id')}, ${q('order_id')})`
            );
            const fkCount = (sql.match(/FOREIGN KEY\(/g) ?? []).length;
            // self, two circular, order->user, composite, two junction
            expect(fkCount).toBe(7);
        });
    }

    it('ClickHouse reports every relationship it cannot keep', () => {
        const { sql, warnings } = exportSQL(
            buildRichDiagram(DatabaseType.POSTGRESQL),
            DatabaseType.CLICKHOUSE
        );
        expect(sql).not.toMatch(/FOREIGN KEY|REFERENCES/);
        const fkWarning = warnings.find((w) =>
            w.startsWith('ClickHouse has no foreign keys')
        );
        for (const name of [
            'user_manager_fk',
            'user_department_fk',
            'department_head_fk',
            'order_user_fk',
            'order_item_order_fk',
        ]) {
            expect(fkWarning).toContain(name);
        }
    });
});

describe('referential actions', () => {
    const action = (target: DatabaseType) =>
        exportSQL(buildRichDiagram(DatabaseType.POSTGRESQL), target);

    it.each([
        DatabaseType.POSTGRESQL,
        DatabaseType.COCKROACHDB,
        DatabaseType.MYSQL,
        DatabaseType.MARIADB,
        DatabaseType.SQLITE,
        DatabaseType.SNOWFLAKE,
    ])('%s keeps ON DELETE and ON UPDATE', (target) => {
        const { sql, warnings } = action(target);
        expect(sql).toMatch(
            /order_item_order_fk.*ON DELETE CASCADE ON UPDATE CASCADE/s
        );
        expect(sql).toMatch(/user_manager_fk.*ON DELETE SET NULL/s);
        expect(warnings.join('\n')).not.toMatch(/ON (DELETE|UPDATE)/);
    });

    it('Oracle keeps ON DELETE and reports the missing ON UPDATE', () => {
        const { sql, warnings } = action(DatabaseType.ORACLE);
        expect(sql).toMatch(
            /"order_item_order_fk" FOREIGN KEY.*ON DELETE CASCADE;/
        );
        expect(
            stripLiteralsAndComments(sql, DatabaseType.ORACLE)
        ).not.toContain('ON UPDATE');
        expect(warnings).toContain(
            'Oracle does not support ON UPDATE CASCADE; left out: order_item_order_fk (order - order item).'
        );
    });

    it('SQL Server replaces a self-referencing SET NULL with NO ACTION', () => {
        const { sql, warnings } = action(DatabaseType.SQL_SERVER);
        expect(sql).toMatch(
            /\[user_manager_fk\] FOREIGN KEY\(\[manager_id\]\) REFERENCES \[dbo\]\.\[user\]\(\[id\]\);/
        );
        expect(sql).toMatch(
            /\[order_item_order_fk\].*ON DELETE CASCADE ON UPDATE CASCADE;/
        );
        expect(warnings.join('\n')).toContain(
            'SQL Server rejects multiple or cyclic cascade paths; ON DELETE SET NULL replaced by NO ACTION: user_manager_fk (user - user).'
        );
    });

    it('BigQuery marks keys NOT ENFORCED and reports dropped actions', () => {
        const { sql, warnings } = action(DatabaseType.BIGQUERY);
        expect(
            stripLiteralsAndComments(sql, DatabaseType.BIGQUERY)
        ).not.toMatch(/ON (DELETE|UPDATE)/);
        expect(sql).toMatch(/PRIMARY KEY \(`id`\) NOT ENFORCED/);
        expect(sql).toMatch(
            /REFERENCES `public`\.`user`\(`id`\) NOT ENFORCED;/
        );
        expect(warnings.join('\n')).toContain(
            'BigQuery does not support ON DELETE CASCADE; left out: order_user_fk (user - order), order_item_order_fk (order - order item).'
        );
    });
});

describe('MySQL references across databases', () => {
    it.each([DatabaseType.MYSQL, DatabaseType.MARIADB])(
        '%s qualifies a referenced table in the current database at run time',
        (target) => {
            const { sql } = exportSQL(
                buildRichDiagram(DatabaseType.POSTGRESQL),
                target
            );
            // sales.order -> user: MySQL would look for sales.user
            expect(sql).toContain(
                "SET @schemacanvas_fk = CONCAT('ALTER TABLE `sales`.`order` ADD CONSTRAINT `order_user_fk` FOREIGN KEY(`user_id`) REFERENCES `', REPLACE(DATABASE(), '`', '``'), '`.`user`(`id`) ON DELETE CASCADE');\nPREPARE schemacanvas_fk FROM @schemacanvas_fk;\nEXECUTE schemacanvas_fk;\nDEALLOCATE PREPARE schemacanvas_fk;"
            );
            // references inside one database stay plain
            expect(sql).toContain(
                'ALTER TABLE `sales`.`order item` ADD CONSTRAINT `order_item_order_fk` FOREIGN KEY(`tenant_id`, `order_id`) REFERENCES `sales`.`order`(`tenant_id`, `id`) ON DELETE CASCADE ON UPDATE CASCADE;'
            );
        }
    );
});
