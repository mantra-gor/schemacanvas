// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { DatabaseType } from '@/lib/domain/database-type';
import type { Diagram } from '@/lib/domain/diagram';
import { loadDatabaseMetadata } from '../metadata-types/database-metadata';
import { loadFromDatabaseMetadata } from '../import';
import { isStringMetadataJson } from '../utils';
import { getSQLiteQuery } from '../scripts/sqlite-script';

const b64 = (text: string) => Buffer.from(text, 'utf8').toString('base64');

const load = async (json: string, databaseType: DatabaseType) => {
    const warnings: string[] = [];
    const diagram = await loadFromDatabaseMetadata({
        databaseType,
        databaseMetadata: loadDatabaseMetadata(json),
        warnings,
    });
    return { diagram, warnings };
};

const relationships = (diagram: Diagram) =>
    (diagram.relationships ?? []).map((rel) => {
        const source = diagram.tables!.find((t) => t.id === rel.sourceTableId)!;
        const target = diagram.tables!.find((t) => t.id === rel.targetTableId)!;
        return {
            name: rel.name,
            pair: `${source.name}.${source.fields.find((f) => f.id === rel.sourceFieldId)!.name} -> ${target.name}.${target.fields.find((f) => f.id === rel.targetFieldId)!.name}`,
            onDelete: rel.onDelete ?? undefined,
            onUpdate: rel.onUpdate ?? undefined,
        };
    });

const field = (diagram: Diagram, table: string, name: string) =>
    diagram
        .tables!.find((t) => t.name === table)!
        .fields.find((f) => f.name === name)!;

/** Shaped like the output of snowflake-script.ts (OBJECT_CONSTRUCT drops NULLs) */
const snowflakeSample = JSON.stringify({
    fk_info: [
        {
            schema: 'PUBLIC',
            table: 'ORDERS',
            column: 'REGION',
            foreign_key_name: 'FK_REGION',
            reference_schema: 'PUBLIC',
            reference_table: 'REGIONS',
            reference_column: 'REGION',
            fk_def: 'FOREIGN KEY (REGION) REFERENCES REGIONS(REGION) ON UPDATE NO ACTION ON DELETE CASCADE',
        },
        {
            schema: 'PUBLIC',
            table: 'ORDERS',
            column: 'CODE',
            foreign_key_name: 'FK_REGION',
            reference_schema: 'PUBLIC',
            reference_table: 'REGIONS',
            reference_column: 'CODE',
            fk_def: 'FOREIGN KEY (CODE) REFERENCES REGIONS(CODE) ON UPDATE NO ACTION ON DELETE CASCADE',
        },
    ],
    pk_info: [
        {
            schema: 'PUBLIC',
            table: 'REGIONS',
            column: 'REGION',
            pk_def: 'PRIMARY KEY (REGION)',
        },
        {
            schema: 'PUBLIC',
            table: 'REGIONS',
            column: 'CODE',
            pk_def: 'PRIMARY KEY (CODE)',
        },
        {
            schema: 'PUBLIC',
            table: 'ORDERS',
            column: 'ID',
            pk_def: 'PRIMARY KEY (ID)',
        },
    ],
    indexes: [
        {
            schema: 'PUBLIC',
            table: 'ORDERS',
            name: 'UQ_ORDERS_NUMBER',
            column: 'ORDER_NUMBER',
            index_type: 'unique',
            unique: true,
            direction: 'asc',
            column_position: 1,
        },
    ],
    columns: [
        {
            schema: 'PUBLIC',
            table: 'REGIONS',
            name: 'REGION',
            type: 'text',
            ordinal_position: 1,
            nullable: false,
            character_maximum_length: '10',
            collation: null,
            is_identity: false,
        },
        {
            schema: 'PUBLIC',
            table: 'REGIONS',
            name: 'CODE',
            type: 'text',
            ordinal_position: 2,
            nullable: false,
            character_maximum_length: '10',
            is_identity: false,
        },
        {
            schema: 'PUBLIC',
            table: 'ORDERS',
            name: 'ID',
            type: 'number',
            ordinal_position: 1,
            nullable: false,
            precision: { precision: 38, scale: 0 },
            is_identity: true,
        },
        {
            schema: 'PUBLIC',
            table: 'ORDERS',
            name: 'ORDER_NUMBER',
            type: 'text',
            ordinal_position: 2,
            nullable: false,
            character_maximum_length: '16777216',
            is_identity: false,
        },
        {
            schema: 'PUBLIC',
            table: 'ORDERS',
            name: 'REGION',
            type: 'text',
            ordinal_position: 3,
            nullable: true,
            character_maximum_length: '10',
            is_identity: false,
        },
        {
            schema: 'PUBLIC',
            table: 'ORDERS',
            name: 'CODE',
            type: 'text',
            ordinal_position: 4,
            nullable: true,
            character_maximum_length: '10',
            is_identity: false,
        },
        {
            schema: 'PUBLIC',
            table: 'ORDERS',
            name: 'CREATED',
            type: 'timestamp_ntz',
            ordinal_position: 5,
            nullable: true,
            default: 'CURRENT_TIMESTAMP()',
            comment: 'creation time',
            is_identity: false,
        },
        {
            schema: 'PUBLIC',
            table: 'V_ORDERS',
            name: 'ID',
            type: 'number',
            ordinal_position: 1,
            nullable: true,
            precision: { precision: 38, scale: 0 },
            is_identity: false,
        },
    ],
    tables: [
        {
            schema: 'PUBLIC',
            table: 'REGIONS',
            rows: 12,
            type: 'BASE TABLE',
            engine: '',
            collation: '',
        },
        {
            schema: 'PUBLIC',
            table: 'ORDERS',
            rows: 1000,
            type: 'BASE TABLE',
            engine: '',
            collation: '',
            comment: 'all orders',
        },
        {
            schema: 'PUBLIC',
            table: 'V_ORDERS',
            type: 'VIEW',
            engine: '',
            collation: '',
        },
    ],
    views: [
        {
            schema: 'PUBLIC',
            view_name: 'V_ORDERS',
            view_definition: b64(
                'create or replace view V_ORDERS as select ID from ORDERS;'
            ),
        },
    ],
    database_name: 'MY_DB',
    version: '9.1.0',
});

/** Shaped like the output of bigquery-script.ts (TO_JSON_STRING keeps nulls) */
const bigquerySample = JSON.stringify({
    fk_info: [
        {
            schema: 'shop',
            table: 'orders',
            column: 'customer_id',
            foreign_key_name: 'fk_cust',
            reference_schema: 'shop',
            reference_table: 'customers',
            reference_column: 'customer_id',
            fk_def: 'FOREIGN KEY (customer_id) REFERENCES customers(customer_id)',
        },
    ],
    pk_info: [
        {
            schema: 'shop',
            table: 'customers',
            column: 'customer_id',
            pk_def: 'PRIMARY KEY (customer_id)',
        },
        {
            schema: 'shop',
            table: 'orders',
            column: 'order_id',
            pk_def: 'PRIMARY KEY (order_id)',
        },
    ],
    columns: [
        {
            schema: 'shop',
            table: 'customers',
            name: 'customer_id',
            type: 'int64',
            ordinal_position: 1,
            nullable: false,
            character_maximum_length: null,
            precision: null,
            default: null,
            collation: null,
            comment: 'Customer key',
            is_array: false,
        },
        {
            schema: 'shop',
            table: 'customers',
            name: 'name',
            type: 'string',
            ordinal_position: 2,
            nullable: true,
            character_maximum_length: '100',
            precision: null,
            default: null,
            collation: null,
            comment: null,
            is_array: false,
        },
        {
            schema: 'shop',
            table: 'customers',
            name: 'tags',
            type: 'string',
            ordinal_position: 3,
            nullable: true,
            character_maximum_length: null,
            precision: null,
            default: null,
            collation: null,
            comment: null,
            is_array: true,
        },
        {
            schema: 'shop',
            table: 'orders',
            name: 'order_id',
            type: 'int64',
            ordinal_position: 1,
            nullable: false,
            character_maximum_length: null,
            precision: null,
            default: null,
            collation: null,
            comment: null,
            is_array: false,
        },
        {
            schema: 'shop',
            table: 'orders',
            name: 'customer_id',
            type: 'int64',
            ordinal_position: 2,
            nullable: true,
            character_maximum_length: null,
            precision: null,
            default: null,
            collation: null,
            comment: null,
            is_array: false,
        },
        {
            schema: 'shop',
            table: 'orders',
            name: 'total',
            type: 'numeric',
            ordinal_position: 3,
            nullable: true,
            character_maximum_length: null,
            precision: { precision: 12, scale: 2 },
            default: '0',
            collation: null,
            comment: null,
            is_array: false,
        },
    ],
    tables: [
        {
            schema: 'shop',
            table: 'customers',
            type: 'BASE TABLE',
            engine: '',
            collation: '',
            comment: 'All customers',
        },
        {
            schema: 'shop',
            table: 'orders',
            type: 'BASE TABLE',
            engine: '',
            collation: '',
            comment: null,
        },
    ],
    views: [],
    indexes: [],
    database_name: 'my-project.shop',
    version: 'BigQuery',
});

describe('Snowflake metadata import', () => {
    it('imports tables, composite foreign keys with actions, comments and views', async () => {
        expect(isStringMetadataJson(snowflakeSample)).toBe(true);
        const { diagram, warnings } = await load(
            snowflakeSample,
            DatabaseType.SNOWFLAKE
        );
        expect(warnings).toEqual([]);
        expect(diagram.name).toBe('MY_DB');
        expect(diagram.tables?.map((t) => t.name).sort()).toEqual([
            'ORDERS',
            'REGIONS',
            'V_ORDERS',
        ]);
        expect(relationships(diagram)).toEqual([
            {
                name: 'FK_REGION',
                pair: 'REGIONS.REGION -> ORDERS.REGION',
                onDelete: 'cascade',
                onUpdate: undefined,
            },
            {
                name: 'FK_REGION',
                pair: 'REGIONS.CODE -> ORDERS.CODE',
                onDelete: 'cascade',
                onUpdate: undefined,
            },
        ]);
        expect(field(diagram, 'ORDERS', 'ID')).toMatchObject({
            primaryKey: true,
            increment: true,
            precision: 38,
        });
        expect(field(diagram, 'ORDERS', 'CREATED').comments).toBe(
            'creation time'
        );
        expect(
            diagram
                .tables!.find((t) => t.name === 'ORDERS')!
                .indexes.some(
                    (index) => index.name === 'UQ_ORDERS_NUMBER' && index.unique
                )
        ).toBe(true);
        expect(diagram.tables!.find((t) => t.name === 'V_ORDERS')!.isView).toBe(
            true
        );
    });
});

describe('BigQuery metadata import', () => {
    it('imports tables, keys, arrays and descriptions', async () => {
        const { diagram, warnings } = await load(
            bigquerySample,
            DatabaseType.BIGQUERY
        );
        expect(warnings).toEqual([]);
        expect(relationships(diagram)).toEqual([
            {
                name: 'fk_cust',
                pair: 'customers.customer_id -> orders.customer_id',
                onDelete: undefined,
                onUpdate: undefined,
            },
        ]);
        expect(field(diagram, 'customers', 'tags').isArray).toBe(true);
        expect(field(diagram, 'customers', 'name')).toMatchObject({
            type: { id: 'string' },
            characterMaximumLength: '100',
        });
        expect(field(diagram, 'orders', 'total')).toMatchObject({
            precision: 12,
            scale: 2,
        });
        expect(
            diagram.tables!.find((t) => t.name === 'customers')!.comments
        ).toBe('All customers');
    });
});

describe('metadata normalisation', () => {
    it('accepts ClickHouse string booleans, empty numbers and indexes without columns', async () => {
        const json = JSON.stringify({
            fk_info: [],
            pk_info: [
                {
                    schema: 'default',
                    table: 'events',
                    column: 'id',
                    pk_def: 'PRIMARY KEY(id)',
                },
            ],
            columns: [
                {
                    schema: 'default',
                    table: 'events',
                    name: 'id',
                    ordinal_position: 1,
                    type: 'UInt64',
                    nullable: 'false',
                    default: '',
                    comment: '',
                },
                {
                    schema: 'default',
                    table: 'events',
                    name: 'note',
                    ordinal_position: '2',
                    type: 'Nullable(String)',
                    nullable: 'false',
                    default: '',
                    comment: '',
                },
            ],
            indexes: [
                {
                    schema: 'default',
                    table: 'events',
                    name: 'idx_note',
                    index_type: '',
                    cardinality: '',
                    size: '',
                    unique: 'false',
                },
            ],
            tables: [
                {
                    schema: 'default',
                    table: 'events',
                    rows: 10,
                    type: 'TABLE',
                    engine: 'MergeTree',
                    collation: '',
                    size: 100,
                    comment: '',
                },
            ],
            views: null,
            database_name: 'default',
            version: '24.3',
        });
        expect(isStringMetadataJson(json)).toBe(true);
        const { diagram } = await load(json, DatabaseType.CLICKHOUSE);
        expect(field(diagram, 'events', 'note').nullable).toBe(true);
        expect(field(diagram, 'events', 'id').nullable).toBe(false);
    });

    it('pairs cross-joined composite foreign key rows by position', async () => {
        const row = (column: string, reference: string) => ({
            schema: 'public',
            table: 'orders',
            column,
            foreign_key_name: 'fk_region',
            reference_schema: 'public',
            reference_table: 'regions',
            reference_column: reference,
            fk_def: 'FOREIGN KEY (region, code) REFERENCES regions(region, code) ON DELETE SET NULL',
        });
        const column = (table: string, name: string, position: number) => ({
            schema: 'public',
            table,
            name,
            type: 'text',
            ordinal_position: position,
            nullable: true,
        });
        const json = JSON.stringify({
            fk_info: [
                row('region', 'region'),
                row('region', 'code'),
                row('code', 'region'),
                row('code', 'code'),
            ],
            pk_info: [
                // Oracle style: one row with the columns joined
                {
                    schema: 'public',
                    table: 'regions',
                    column: 'region,code',
                    pk_def: '',
                },
            ],
            columns: [
                column('regions', 'region', 1),
                column('regions', 'code', 2),
                column('orders', 'region', 1),
                column('orders', 'code', 2),
            ],
            indexes: [],
            tables: [
                { schema: 'public', table: 'regions' },
                { schema: 'public', table: 'orders' },
            ],
            views: [],
            database_name: 'db',
            version: '16',
        });
        const { diagram } = await load(json, DatabaseType.POSTGRESQL);
        expect(relationships(diagram)).toEqual([
            {
                name: 'fk_region',
                pair: 'regions.region -> orders.region',
                onDelete: 'set null',
                onUpdate: undefined,
            },
            {
                name: 'fk_region',
                pair: 'regions.code -> orders.code',
                onDelete: 'set null',
                onUpdate: undefined,
            },
        ]);
        expect(
            diagram
                .tables!.find((t) => t.name === 'regions')!
                .fields.map((f) => f.primaryKey)
        ).toEqual([true, true]);
    });

    it('explains invalid metadata with the bad path', () => {
        expect(() => loadDatabaseMetadata('{"fk_info": [}')).toThrow(
            /^Invalid JSON/
        );
        expect(() =>
            loadDatabaseMetadata(
                JSON.stringify({
                    fk_info: [],
                    pk_info: [],
                    columns: [
                        {
                            schema: 'a',
                            table: 'b',
                            type: 'int',
                            ordinal_position: 1,
                            nullable: true,
                        },
                    ],
                    indexes: [],
                    tables: [],
                    views: [],
                    database_name: '',
                    version: '',
                })
            )
        ).toThrow('columns[0].name: required string is missing');
    });
});

describe('SQLite metadata script on node:sqlite', () => {
    it('reports composite and implicit foreign keys that import correctly', async () => {
        const db = new DatabaseSync(':memory:');
        try {
            db.exec(`
                CREATE TABLE regions (region TEXT, code TEXT, PRIMARY KEY (region, code));
                CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT UNIQUE);
                CREATE TABLE orders (
                    id INTEGER PRIMARY KEY,
                    user_id INTEGER REFERENCES users ON DELETE CASCADE,
                    region TEXT,
                    code TEXT,
                    FOREIGN KEY (region, code) REFERENCES regions (region, code) ON UPDATE SET NULL
                );
            `);
            const row = db.prepare(getSQLiteQuery()).get() as Record<
                string,
                string
            >;
            const json = Object.values(row)[0];
            const { diagram, warnings } = await load(json, DatabaseType.SQLITE);
            expect(warnings).toEqual([]);
            const rels = relationships(diagram);
            expect(rels).toHaveLength(3);
            expect(rels).toContainEqual(
                expect.objectContaining({
                    pair: 'users.id -> orders.user_id',
                    onDelete: 'cascade',
                })
            );
            const composite = rels.filter((r) => r.pair.startsWith('regions'));
            expect(composite.map((r) => r.pair).sort()).toEqual([
                'regions.code -> orders.code',
                'regions.region -> orders.region',
            ]);
            expect(composite[0].name).toBe(composite[1].name);
            expect(composite[0].onUpdate).toBe('set null');
            expect(
                diagram
                    .tables!.find((t) => t.name === 'regions')!
                    .fields.filter((f) => f.primaryKey)
            ).toHaveLength(2);
        } finally {
            db.close();
        }
    });
});
