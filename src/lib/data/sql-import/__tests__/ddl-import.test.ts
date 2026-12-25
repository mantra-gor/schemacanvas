import { describe, expect, it } from 'vitest';
import { DatabaseType } from '@/lib/domain/database-type';
import type { Diagram } from '@/lib/domain/diagram';
import {
    detectDatabaseType,
    parseSQLError,
    sqlImportToDiagram,
    sqlImportToDiagramWithWarnings,
} from '../index';
import { validateSQL } from '../sql-validator';

const ch = `
CREATE TABLE IF NOT EXISTS analytics.events ON CLUSTER main
(
    \`event_id\` UUID DEFAULT generateUUIDv4(),
    user_id UInt64,
    event_type LowCardinality(String) COMMENT 'kind of event',
    payload Nullable(String),
    tags Array(String),
    props Map(String, String),
    created_at DateTime64(3, 'UTC') DEFAULT now64(),
    amount Decimal(18, 4),
    INDEX idx_type event_type TYPE bloom_filter GRANULARITY 4,
    CONSTRAINT chk_amount CHECK amount >= 0
)
ENGINE = ReplacingMergeTree(created_at)
PARTITION BY toYYYYMM(created_at)
ORDER BY (user_id, event_id)
TTL created_at + INTERVAL 1 YEAR
SETTINGS index_granularity = 8192
COMMENT 'all events';

CREATE TABLE analytics.users (id UInt64, name String, email Nullable(String)) ENGINE = MergeTree PRIMARY KEY id ORDER BY (id, name);
CREATE MATERIALIZED VIEW analytics.daily TO analytics.daily_tbl AS SELECT toDate(created_at) AS day, count() AS c FROM analytics.events GROUP BY day;
CREATE VIEW analytics.v_users AS SELECT u.id, u.name FROM analytics.users AS u JOIN analytics.events e ON e.user_id = u.id;
`;

const sf = `
create or replace transient table "MY_DB"."PUBLIC"."CUSTOMERS" (
    ID NUMBER(38,0) NOT NULL AUTOINCREMENT START 1 INCREMENT 1,
    NAME VARCHAR(200) COLLATE 'en-ci' COMMENT 'full name',
    META VARIANT,
    CREATED TIMESTAMP_NTZ(9) DEFAULT CURRENT_TIMESTAMP(),
    constraint PK_CUSTOMERS primary key (ID)
) COMMENT = 'customers' CLUSTER BY (NAME);
CREATE TABLE IF NOT EXISTS ORDERS (
    ORDER_ID INT IDENTITY(1,1) PRIMARY KEY,
    CUSTOMER_ID NUMBER(38,0) REFERENCES CUSTOMERS(ID),
    REGION VARCHAR, CODE VARCHAR,
    TOTAL NUMBER(12,2) NOT NULL DEFAULT 0,
    FOREIGN KEY (REGION, CODE) REFERENCES REGIONS (REGION, CODE) ON DELETE CASCADE NOT ENFORCED
);
CREATE TABLE REGIONS (REGION VARCHAR, CODE VARCHAR, PRIMARY KEY (REGION, CODE));
ALTER TABLE ORDERS ADD CONSTRAINT FK_X FOREIGN KEY (CUSTOMER_ID) REFERENCES CUSTOMERS (ID) ON UPDATE NO ACTION;
COMMENT ON COLUMN ORDERS.TOTAL IS 'order total';
CREATE OR REPLACE SECURE VIEW V_ORDERS COMMENT='v' AS SELECT o.ORDER_ID, c.NAME FROM ORDERS o JOIN CUSTOMERS c ON c.ID = o.CUSTOMER_ID;
`;

const bq = `
CREATE TABLE IF NOT EXISTS \`my-project.shop.customers\` (
  customer_id INT64 NOT NULL OPTIONS(description="Customer key"),
  name STRING(100),
  addresses ARRAY<STRUCT<street STRING, city STRING>>,
  tags ARRAY<STRING>,
  created TIMESTAMP DEFAULT CURRENT_TIMESTAMP(),
  PRIMARY KEY (customer_id) NOT ENFORCED
)
PARTITION BY DATE(created)
CLUSTER BY name
OPTIONS(description="All customers", labels=[("env","prod")]);
CREATE TABLE my-project.shop.orders (
  order_id INT64,
  customer_id INT64,
  total NUMERIC(12, 2),
  PRIMARY KEY (order_id) NOT ENFORCED,
  CONSTRAINT fk_cust FOREIGN KEY (customer_id) REFERENCES shop.customers(customer_id) NOT ENFORCED
);
CREATE OR REPLACE VIEW shop.v AS (SELECT * FROM \`my-project.shop.orders\`);
`;

const importAs = (sql: string, databaseType: DatabaseType) =>
    sqlImportToDiagramWithWarnings({
        sqlContent: sql,
        sourceDatabaseType: databaseType,
        targetDatabaseType: databaseType,
    });

const table = (diagram: Diagram, name: string) => {
    const found = diagram.tables?.find((t) => t.name === name);
    if (!found) throw new Error(`no table ${name}`);
    return found;
};

const field = (diagram: Diagram, tableName: string, name: string) => {
    const found = table(diagram, tableName).fields.find((f) => f.name === name);
    if (!found) throw new Error(`no field ${tableName}.${name}`);
    return found;
};

/** "source.column -> target.column" per relationship, model direction */
const relationships = (diagram: Diagram) =>
    (diagram.relationships ?? []).map((rel) => {
        const source = diagram.tables!.find((t) => t.id === rel.sourceTableId)!;
        const target = diagram.tables!.find((t) => t.id === rel.targetTableId)!;
        const sourceField = source.fields.find(
            (f) => f.id === rel.sourceFieldId
        )!;
        const targetField = target.fields.find(
            (f) => f.id === rel.targetFieldId
        )!;
        return {
            name: rel.name,
            pair: `${source.name}.${sourceField.name} -> ${target.name}.${targetField.name}`,
            cardinality: `${rel.sourceCardinality}:${rel.targetCardinality}`,
            onDelete: rel.onDelete ?? undefined,
            onUpdate: rel.onUpdate ?? undefined,
        };
    });

const dependencies = (diagram: Diagram) =>
    (diagram.dependencies ?? []).map((dependency) => {
        const name = (id: string) =>
            diagram.tables!.find((t) => t.id === id)!.name;
        return `${name(dependency.dependentTableId)} -> ${name(dependency.tableId)}`;
    });

describe('ClickHouse DDL import', () => {
    it('reads types, keys, comments, indexes and views', async () => {
        const { diagram, warnings } = await importAs(
            ch,
            DatabaseType.CLICKHOUSE
        );

        const events = table(diagram, 'events');
        expect(events.schema).toBe('analytics');
        expect(events.comments).toBe('all events');
        expect(events.checkConstraints?.map((c) => c.expression)).toEqual([
            'amount >= 0',
        ]);
        // ORDER BY is the primary key when PRIMARY KEY is absent
        expect(
            events.fields.filter((f) => f.primaryKey).map((f) => f.name)
        ).toEqual(['event_id', 'user_id']);
        expect(events.indexes.find((i) => i.name === 'idx_type')).toBeTruthy();

        expect(field(diagram, 'events', 'user_id')).toMatchObject({
            type: { id: 'uint64' },
            nullable: false,
        });
        expect(field(diagram, 'events', 'payload')).toMatchObject({
            type: { id: 'string' },
            nullable: true,
        });
        expect(field(diagram, 'events', 'event_type')).toMatchObject({
            type: { name: 'LowCardinality(String)' },
            comments: 'kind of event',
        });
        expect(field(diagram, 'events', 'created_at').type.name).toBe(
            "DateTime64(3, 'UTC')"
        );
        expect(field(diagram, 'events', 'amount')).toMatchObject({
            type: { id: 'decimal' },
            precision: 18,
            scale: 4,
        });
        expect(field(diagram, 'events', 'event_id').default).toBe(
            'generateUUIDv4()'
        );

        const users = table(diagram, 'users');
        expect(
            users.fields.filter((f) => f.primaryKey).map((f) => f.name)
        ).toEqual(['id']);

        expect(table(diagram, 'v_users').isView).toBe(true);
        expect(
            table(diagram, 'v_users').fields.map((f) => [f.name, f.type.id])
        ).toEqual([
            ['id', 'uint64'],
            ['name', 'string'],
        ]);
        expect(dependencies(diagram)).toEqual(
            expect.arrayContaining(['v_users -> users', 'v_users -> events'])
        );

        // SETTINGS index_granularity = 8192 is what every table has anyway
        expect(warnings).toEqual([
            'Table "users": ORDER BY columns name are not part of the primary key and are not kept',
            'Table "events": ENGINE, PARTITION BY, TTL are not kept in the diagram',
        ]);
    });
});

describe('Snowflake DDL import', () => {
    it('reads quoted paths, identity, comments, composite and ALTER keys', async () => {
        const { diagram, warnings } = await importAs(
            sf,
            DatabaseType.SNOWFLAKE
        );

        const customers = table(diagram, 'CUSTOMERS');
        expect(customers.schema).toBe('PUBLIC');
        expect(customers.comments).toBe('customers');
        expect(customers.indexes.find((i) => i.isPrimaryKey)?.name).toBe(
            'PK_CUSTOMERS'
        );
        expect(field(diagram, 'CUSTOMERS', 'ID')).toMatchObject({
            type: { id: 'number' },
            precision: 38,
            scale: 0,
            increment: true,
            primaryKey: true,
        });
        expect(field(diagram, 'CUSTOMERS', 'NAME')).toMatchObject({
            characterMaximumLength: '200',
            comments: 'full name',
            collation: 'en-ci',
        });
        expect(field(diagram, 'CUSTOMERS', 'META').type.id).toBe('variant');
        expect(field(diagram, 'ORDERS', 'ORDER_ID').increment).toBe(true);
        expect(field(diagram, 'ORDERS', 'TOTAL').comments).toBe('order total');

        expect(relationships(diagram)).toEqual(
            expect.arrayContaining([
                {
                    name: 'FK_X',
                    pair: 'CUSTOMERS.ID -> ORDERS.CUSTOMER_ID',
                    cardinality: 'one:many',
                    onDelete: undefined,
                    onUpdate: 'no action',
                },
                expect.objectContaining({
                    pair: 'REGIONS.REGION -> ORDERS.REGION',
                    onDelete: 'cascade',
                }),
                expect.objectContaining({
                    pair: 'REGIONS.CODE -> ORDERS.CODE',
                    onDelete: 'cascade',
                }),
            ])
        );
        expect(relationships(diagram)).toHaveLength(3);
        const composite = relationships(diagram).filter((r) =>
            r.pair.startsWith('REGIONS')
        );
        expect(composite[0].name).toBe(composite[1].name);

        expect(table(diagram, 'V_ORDERS').comments).toBe('v');
        expect(dependencies(diagram).sort()).toEqual([
            'V_ORDERS -> CUSTOMERS',
            'V_ORDERS -> ORDERS',
        ]);
        expect(warnings).toEqual([
            'Table "CUSTOMERS": CLUSTER BY is not kept in the diagram',
        ]);
    });
});

describe('BigQuery DDL import', () => {
    it('reads project.dataset.table, OPTIONS, ARRAY and STRUCT', async () => {
        const { diagram, warnings } = await importAs(bq, DatabaseType.BIGQUERY);

        const customers = table(diagram, 'customers');
        expect(customers.schema).toBe('shop');
        expect(customers.comments).toBe('All customers');
        expect(field(diagram, 'customers', 'customer_id')).toMatchObject({
            type: { id: 'int64' },
            nullable: false,
            primaryKey: true,
            comments: 'Customer key',
        });
        expect(field(diagram, 'customers', 'name')).toMatchObject({
            type: { id: 'string' },
            characterMaximumLength: '100',
        });
        expect(field(diagram, 'customers', 'tags')).toMatchObject({
            type: { id: 'string' },
            isArray: true,
        });
        expect(field(diagram, 'customers', 'addresses')).toMatchObject({
            type: { id: 'struct', name: 'struct<street STRING, city STRING>' },
            isArray: true,
        });
        expect(field(diagram, 'orders', 'total')).toMatchObject({
            precision: 12,
            scale: 2,
        });
        expect(relationships(diagram)).toEqual([
            expect.objectContaining({
                name: 'fk_cust',
                pair: 'customers.customer_id -> orders.customer_id',
            }),
        ]);
        // SELECT * copies the columns of the source table
        expect(table(diagram, 'v').fields.map((f) => f.name)).toEqual([
            'order_id',
            'customer_id',
            'total',
        ]);
        expect(dependencies(diagram)).toEqual(['v -> orders']);
        expect(warnings).toEqual([
            'Table "customers": PARTITION BY, CLUSTER BY, OPTIONS are not kept in the diagram',
        ]);
    });
});

const portable = `
CREATE TABLE users (id INT PRIMARY KEY, name VARCHAR(100) NOT NULL);
CREATE TABLE regions (region VARCHAR(10), code VARCHAR(10), PRIMARY KEY (region, code));
CREATE TABLE orders (
  id INT PRIMARY KEY,
  user_id INT,
  region VARCHAR(10),
  code VARCHAR(10),
  CONSTRAINT fk_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (region, code) REFERENCES regions (region, code) ON UPDATE SET NULL
);
CREATE VIEW big_orders AS SELECT * FROM orders;
`;

const portableFor: Record<string, string> = {
    [DatabaseType.ORACLE]: portable
        .replace(/VARCHAR/g, 'VARCHAR2')
        .replace(/\bINT\b/g, 'NUMBER')
        // Oracle has no ON UPDATE
        .replace(' ON UPDATE SET NULL', ' ON DELETE SET NULL'),
    [DatabaseType.SQLITE]: portable.replace(/INT PRIMARY/g, 'INTEGER PRIMARY'),
    [DatabaseType.CLICKHOUSE]: portable,
    [DatabaseType.BIGQUERY]: portable
        .replace(/VARCHAR\(\d+\)/g, 'STRING')
        .replace(/\bINT\b/g, 'INT64')
        .replace(/PRIMARY KEY( \([^)]*\))?/g, 'PRIMARY KEY$1 NOT ENFORCED')
        .replace(/\) ON (DELETE CASCADE|UPDATE SET NULL)/g, ') NOT ENFORCED'),
};

describe('foreign key actions and composite keys in every dialect', () => {
    const dialects = [
        DatabaseType.POSTGRESQL,
        DatabaseType.COCKROACHDB,
        DatabaseType.MYSQL,
        DatabaseType.MARIADB,
        DatabaseType.SQL_SERVER,
        DatabaseType.SQLITE,
        DatabaseType.ORACLE,
        DatabaseType.CLICKHOUSE,
        DatabaseType.SNOWFLAKE,
        DatabaseType.BIGQUERY,
    ];

    it.each(dialects)('%s', async (databaseType) => {
        const sql = portableFor[databaseType] ?? portable;
        const { diagram } = await importAs(sql, databaseType);
        const rels = relationships(diagram);
        const hasActions = databaseType !== DatabaseType.BIGQUERY;

        expect(rels).toHaveLength(3);
        expect(rels).toContainEqual({
            name: 'fk_user',
            pair: 'users.id -> orders.user_id',
            cardinality: 'one:many',
            onDelete: hasActions ? 'cascade' : undefined,
            onUpdate: undefined,
        });
        const composite = rels.filter((r) => r.pair.startsWith('regions.'));
        expect(composite.map((r) => r.pair)).toEqual([
            'regions.region -> orders.region',
            'regions.code -> orders.code',
        ]);
        expect(composite[0].name).toBeTruthy();
        expect(composite[0].name).toBe(composite[1].name);
        // A member of a composite key does not make the link one-to-one
        expect(composite.map((r) => r.cardinality)).toEqual([
            'one:many',
            'one:many',
        ]);
        if (databaseType === DatabaseType.ORACLE) {
            expect(composite.map((r) => r.onDelete)).toEqual([
                'set null',
                'set null',
            ]);
        } else if (hasActions) {
            expect(composite.map((r) => r.onUpdate)).toEqual([
                'set null',
                'set null',
            ]);
        }

        const view = table(diagram, 'big_orders');
        expect(view.isView).toBe(true);
        expect(view.fields.map((f) => f.name)).toEqual([
            'id',
            'user_id',
            'region',
            'code',
        ]);
        expect(dependencies(diagram)).toEqual(['big_orders -> orders']);
    });
});

describe('errors and warnings', () => {
    it('rejects an unterminated string with its line', async () => {
        const sql = `CREATE TABLE a (id int);\nCREATE TABLE b (\n  name text DEFAULT 'oops\n);`;
        for (const databaseType of [
            DatabaseType.CLICKHOUSE,
            DatabaseType.SNOWFLAKE,
            DatabaseType.BIGQUERY,
        ]) {
            await expect(importAs(sql, databaseType)).rejects.toThrow(
                /^Line 3: Unterminated string/
            );
        }
    });

    it('imports what it can read and warns about unbalanced parentheses', async () => {
        const { diagram, warnings } = await importAs(
            'CREATE TABLE a (id int);\nCREATE TABLE b (\n  name String',
            DatabaseType.CLICKHOUSE
        );
        expect(diagram.tables?.map((t) => t.name)).toEqual(['a', 'b']);
        expect(warnings[0]).toMatch(/^Line 2: /);
    });

    it('fails with a message instead of an empty diagram', async () => {
        for (const databaseType of [
            DatabaseType.POSTGRESQL,
            DatabaseType.MYSQL,
            DatabaseType.SQLITE,
            DatabaseType.CLICKHOUSE,
            DatabaseType.SNOWFLAKE,
            DatabaseType.BIGQUERY,
        ]) {
            await expect(
                sqlImportToDiagram({
                    sqlContent: 'SELECT 1;',
                    sourceDatabaseType: databaseType,
                    targetDatabaseType: databaseType,
                })
            ).rejects.toThrow(/no CREATE TABLE/);
        }
        const result = await parseSQLError({
            sqlContent: "CREATE TABLE t (\n  a int,\n  b text DEFAULT 'x\n",
            sourceDatabaseType: DatabaseType.SNOWFLAKE,
        });
        expect(result.success).toBe(false);
        expect(result.line).toBe(3);
    });

    it('warns about foreign keys to tables missing from the script', async () => {
        const { warnings } = await importAs(
            'CREATE TABLE a (id INT64, b_id INT64, FOREIGN KEY (b_id) REFERENCES b(id) NOT ENFORCED);',
            DatabaseType.BIGQUERY
        );
        expect(warnings).toEqual([
            'Line 1: foreign key (b_id) of "a" references "b", which is not among the imported tables, and was skipped',
        ]);
    });

    it('validates the new dialects with counts and line numbers', () => {
        const valid = validateSQL(sf, DatabaseType.SNOWFLAKE);
        expect(valid).toMatchObject({
            isValid: true,
            tableCount: 3,
            viewCount: 1,
        });
        const invalid = validateSQL(
            "CREATE TABLE x (\n id int DEFAULT 'a",
            DatabaseType.BIGQUERY
        );
        expect(invalid.isValid).toBe(false);
        expect(invalid.errors[0].line).toBe(2);
        const partial = validateSQL(
            'CREATE TABLE x (\n id int',
            DatabaseType.BIGQUERY
        );
        expect(partial.isValid).toBe(true);
        expect(partial.warnings[0].message).toMatch(/^Line 1: /);
    });
});

describe('detectDatabaseType', () => {
    it('recognises the new dialects', () => {
        expect(detectDatabaseType(ch)).toBe(DatabaseType.CLICKHOUSE);
        expect(detectDatabaseType(sf)).toBe(DatabaseType.SNOWFLAKE);
        expect(detectDatabaseType(bq)).toBe(DatabaseType.BIGQUERY);
        expect(
            detectDatabaseType('CREATE TABLE t (id SERIAL PRIMARY KEY);')
        ).toBe(DatabaseType.POSTGRESQL);
    });
});

describe('MySQL inline enums', () => {
    it.each([DatabaseType.MYSQL, DatabaseType.MARIADB])(
        '%s keeps ENUM values as a custom type',
        async (databaseType) => {
            const { diagram } = await importAs(
                "CREATE TABLE orders (id INT PRIMARY KEY, status ENUM('new', 'it''s paid') NOT NULL DEFAULT 'new');",
                databaseType
            );
            expect(diagram.customTypes).toEqual([
                expect.objectContaining({
                    name: 'orders_status',
                    kind: 'enum',
                    values: ['new', "it's paid"],
                }),
            ]);
            expect(field(diagram, 'orders', 'status').type.name).toBe(
                'orders_status'
            );
        }
    );
});
