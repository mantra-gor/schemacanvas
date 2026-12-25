// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DatabaseType } from '@/lib/domain/database-type';
import { describeDiagram } from '@/lib/data/sql-import/__tests__/describe-diagram';
import { filterMetadataByTables, type SelectedTable } from '../filter-metadata';
import { loadFromDatabaseMetadata } from '../import';
import {
    loadDatabaseMetadata,
    type DatabaseMetadata,
} from '../metadata-types/database-metadata';
import { fixMetadataJson } from '../utils';

const readFixture = (name: string) =>
    loadDatabaseMetadata(
        fixMetadataJson(
            readFileSync(
                new URL(`./fixtures/${name}.json`, import.meta.url),
                'utf8'
            )
        )
    );

const describeImport = async (
    databaseMetadata: DatabaseMetadata,
    databaseType: DatabaseType
) =>
    describeDiagram(
        await loadFromDatabaseMetadata({ databaseType, databaseMetadata })
    );

const table = (path: string): SelectedTable => {
    const [name, schema] = path.split('.').reverse();
    return { schema, table: name, type: 'table' };
};
const view = (path: string): SelectedTable => ({
    ...table(path),
    type: 'view',
});

const everything = ({ tables, views }: DatabaseMetadata): SelectedTable[] => [
    ...tables.map(
        ({ schema, table }): SelectedTable => ({ schema, table, type: 'table' })
    ),
    ...views.map(
        ({ schema, view_name }): SelectedTable => ({
            schema,
            table: view_name,
            type: 'view',
        })
    ),
];

const column = (path: string, type = 'integer') => {
    const [schema, table, name] = path.split('.');
    return { schema, table, name, type, ordinal_position: 1, nullable: true };
};

const foreignKey = (from: string, to: string) => {
    const [schema, table, column] = from.split('.');
    const [reference_schema, reference_table, reference_column] = to.split('.');
    return {
        schema,
        table,
        column,
        foreign_key_name: `${table}_${column}_fkey`,
        reference_schema,
        reference_table,
        reference_column,
        fk_def: `FOREIGN KEY (${column}) REFERENCES ${reference_schema}.${reference_table}(${reference_column})`,
    };
};

const shop = loadDatabaseMetadata(
    JSON.stringify({
        database_name: 'shop',
        version: 'PostgreSQL 17.2',
        tables: [
            { schema: 'sales', table: 'orders' },
            { schema: 'sales', table: 'customers' },
            { schema: 'crm', table: 'customers' },
            { schema: 'crm', table: 'visits' },
        ],
        views: [
            { schema: 'sales', view_name: 'open_orders' },
            { schema: 'sales', view_name: 'totals', materialized: true },
        ],
        columns: [
            column('sales.orders.id'),
            column('sales.orders.customer_id'),
            column('sales.orders.parent_id'),
            column('sales.orders.status', 'sales."Order Status"[]'),
            column('sales.orders.price', 'sales.money_box'),
            column('sales.customers.id'),
            column('sales.customers.kind', 'crm.kind'),
            column('crm.customers.id'),
            column('crm.customers.kind', 'crm.kind'),
            column('crm.visits.kind', 'sales.kind'),
            column('sales.open_orders.id'),
            column('sales.totals.day', 'date'),
        ],
        pk_info: ['orders', 'customers'].map((table) => ({
            schema: 'sales',
            table,
            column: 'id',
            pk_def: 'PRIMARY KEY (id)',
        })),
        fk_info: [
            foreignKey('sales.orders.customer_id', 'sales.customers.id'),
            foreignKey('sales.orders.id', 'crm.customers.id'),
            foreignKey('sales.orders.parent_id', 'sales.orders.id'),
        ],
        indexes: [
            ['orders', 'customer_id'],
            ['customers', 'kind'],
            ['totals', 'day'],
        ].map(([table, column]) => ({
            schema: 'sales',
            table,
            name: `${table}_${column}_idx`,
            column,
            index_type: 'btree',
            cardinality: 0,
            size: 0,
            unique: false,
            column_position: 1,
            direction: 'asc',
        })),
        check_constraints: ['orders', 'customers'].map((table) => ({
            schema: 'sales',
            table,
            expression: 'id > 0',
        })),
        custom_types: [
            {
                schema: 'sales',
                type: 'Order Status',
                kind: 'enum',
                values: ['open', 'paid'],
            },
            {
                schema: 'sales',
                type: 'money_box',
                kind: 'composite',
                fields: [
                    { field: 'amount', type: 'numeric(10,2)' },
                    { field: 'currency', type: 'crm.currency' },
                ],
            },
            {
                schema: 'crm',
                type: 'currency',
                kind: 'enum',
                values: ['EUR', 'USD'],
            },
            { schema: 'crm', type: 'kind', kind: 'enum', values: ['a', 'b'] },
            { schema: 'sales', type: 'kind', kind: 'enum', values: ['c'] },
            { schema: 'sales', type: 'spare', kind: 'enum', values: ['d'] },
            { schema: 'crm', type: 'spare', kind: 'enum', values: ['e'] },
        ],
    })
);

const select = (...selectedTables: SelectedTable[]) =>
    filterMetadataByTables({ metadata: shop, selectedTables });

const foreignKeyNames = ({ fk_info }: DatabaseMetadata) =>
    fk_info.map((key) => key.foreign_key_name);

const typeNames = ({ custom_types }: DatabaseMetadata) =>
    custom_types.map(({ schema, type }) => `${schema}.${type}`);

describe('filterMetadataByTables', () => {
    it('keeps a relationship only when both of its tables are selected', () => {
        expect(foreignKeyNames(select(table('sales.orders')))).toEqual([
            'orders_parent_id_fkey',
        ]);
        expect(foreignKeyNames(select(table('sales.customers')))).toEqual([]);
        expect(
            foreignKeyNames(
                select(table('sales.orders'), table('sales.customers'))
            )
        ).toEqual(['orders_customer_id_fkey', 'orders_parent_id_fkey']);
        expect(
            foreignKeyNames(
                select(table('sales.orders'), table('crm.customers'))
            )
        ).toEqual(['orders_id_fkey', 'orders_parent_id_fkey']);
    });

    it('keeps the columns, keys, indexes and checks of the selected tables', () => {
        const { tables, views, columns, pk_info, indexes, check_constraints } =
            select(table('sales.orders'));

        expect(tables.map(({ table }) => table)).toEqual(['orders']);
        expect(views).toEqual([]);
        expect(columns.map(({ name }) => name)).toEqual([
            'id',
            'customer_id',
            'parent_id',
            'status',
            'price',
        ]);
        expect(pk_info.map(({ table }) => table)).toEqual(['orders']);
        expect(indexes.map(({ name }) => name)).toEqual([
            'orders_customer_id_idx',
        ]);
        expect(check_constraints.map(({ table }) => table)).toEqual(['orders']);
    });

    it('keeps the selected views with their columns and indexes', () => {
        const { tables, views, columns, indexes } = select(
            view('sales.totals')
        );

        expect(tables).toEqual([]);
        expect(views.map(({ view_name }) => view_name)).toEqual(['totals']);
        expect(columns.map(({ name }) => name)).toEqual(['day']);
        expect(indexes.map(({ name }) => name)).toEqual(['totals_day_idx']);
    });

    it('tells tables of the same name in two schemas apart', () => {
        const { tables, columns } = select(table('crm.customers'));

        expect(tables).toHaveLength(1);
        expect(tables[0]).toMatchObject({ schema: 'crm', table: 'customers' });
        expect(columns.map(({ schema }) => schema)).toEqual(['crm', 'crm']);
    });

    it('leaves out the types that only the other tables use', () => {
        // crm.currency is part of sales.money_box
        expect(typeNames(select(table('sales.orders')))).toEqual([
            'sales.Order Status',
            'sales.money_box',
            'crm.currency',
            'sales.spare',
        ]);
        expect(typeNames(select(table('sales.customers')))).toEqual([
            'crm.kind',
            'sales.spare',
        ]);
        expect(typeNames(select(table('crm.visits')))).toEqual([
            'sales.kind',
            'crm.spare',
        ]);
    });

    it('works without schemas', () => {
        const metadata = loadDatabaseMetadata(
            JSON.stringify({
                tables: [{ table: 'a' }, { table: 'b' }, { table: 'c' }],
                views: [{ view_name: 'v' }],
                columns: ['a', 'b', 'c', 'v'].map((table) => ({
                    table,
                    name: 'id',
                    type: 'int',
                    ordinal_position: 1,
                    nullable: false,
                })),
                pk_info: [],
                fk_info: ['b', 'c'].map((reference_table) => ({
                    table: 'a',
                    column: 'id',
                    foreign_key_name: `a_${reference_table}`,
                    reference_table,
                    reference_column: 'id',
                    fk_def: `FOREIGN KEY (id) REFERENCES ${reference_table}(id)`,
                })),
                indexes: [],
            })
        );
        const selected = filterMetadataByTables({
            metadata,
            selectedTables: [table('a'), table('b'), view('v')],
        });

        expect(selected.columns.map(({ table }) => table)).toEqual([
            'a',
            'b',
            'v',
        ]);
        expect(foreignKeyNames(selected)).toEqual(['a_b']);
    });

    it('finds a referenced table that is written in another case', () => {
        const metadata: DatabaseMetadata = {
            ...shop,
            fk_info: shop.fk_info.map((key) => ({
                ...key,
                reference_table: key.reference_table.toUpperCase(),
            })),
        };
        const selectFrom = (...selectedTables: SelectedTable[]) =>
            foreignKeyNames(
                filterMetadataByTables({ metadata, selectedTables })
            );

        expect(
            selectFrom(table('sales.orders'), table('sales.customers'))
        ).toEqual(['orders_customer_id_fkey', 'orders_parent_id_fkey']);
        expect(selectFrom(table('sales.orders'))).toEqual([
            'orders_parent_id_fkey',
        ]);
    });

    it.each([
        'awkward.clickhouse',
        'awkward.cockroachdb',
        'awkward.mysql',
        'dbms-metadata.oracle',
        'ddl.bigquery',
        'get-ddl.snowflake',
        'ssms.sql_server',
    ])('changes nothing when all of %s is selected', (name) => {
        const metadata = readFixture(name);

        expect(
            filterMetadataByTables({
                metadata,
                selectedTables: everything(metadata),
            })
        ).toEqual(metadata);
    });

    // Without MySQL: an enum there gets its name from the first table that uses it
    it.each([
        ['dbms-metadata.oracle', DatabaseType.ORACLE],
        ['ddl.bigquery', DatabaseType.BIGQUERY],
        ['get-ddl.snowflake', DatabaseType.SNOWFLAKE],
        ['ssms.sql_server', DatabaseType.SQL_SERVER],
        ['awkward.cockroachdb', DatabaseType.COCKROACHDB],
        ['awkward.clickhouse', DatabaseType.CLICKHOUSE],
    ])(
        'imports each table of %s alone as it is in the whole',
        async (name, databaseType) => {
            const metadata = readFixture(name);
            const all = await describeImport(metadata, databaseType);
            for (const selected of everything(metadata)) {
                const alone = await describeImport(
                    filterMetadataByTables({
                        metadata,
                        selectedTables: [selected],
                    }),
                    databaseType
                );

                expect(
                    alone.filter((line) =>
                        /^(TABLE|(MATERIALIZED )?VIEW) /.test(line)
                    )
                ).toHaveLength(1);
                expect(all).toEqual(expect.arrayContaining(alone));
            }
        }
    );
});
