import { beforeEach, describe, expect, it } from 'vitest';
import { sqlImportToDiagram } from '@/lib/data/sql-import';
import { exportDiagramDBML } from '@/lib/dbml/dbml-export/dbml-export';
import { DatabaseType } from '@/lib/domain/database-type';
import { DBCustomTypeKind } from '@/lib/domain/db-custom-type';
import type { DBField } from '@/lib/domain/db-field';
import type { DBTable } from '@/lib/domain/db-table';
import type { Diagram } from '@/lib/domain/diagram';
import { generateId } from '@/lib/utils';
import { applyDBMLText } from '../apply-dbml-text';

const SQL = `
CREATE TYPE order_status AS ENUM ('new', 'it''s paid');
CREATE TYPE empty_status AS ENUM ();
CREATE TYPE parcel AS (status order_status, weight numeric(6, 2));

CREATE TABLE customers (
    id serial PRIMARY KEY,
    email varchar(120) NOT NULL UNIQUE,
    full_name text COLLATE "C" DEFAULT 'nobody'::text,
    country char(2)
);
COMMENT ON TABLE customers IS 'People who buy';
COMMENT ON COLUMN customers.email IS 'Only one each';

CREATE TABLE orders (
    tenant_id uuid NOT NULL,
    order_no bigint NOT NULL,
    customer_id int NOT NULL,
    status order_status NOT NULL DEFAULT 'new',
    total numeric(10, 2) DEFAULT 0,
    placed_at timestamptz DEFAULT now(),
    CONSTRAINT orders_key PRIMARY KEY (order_no, tenant_id),
    CONSTRAINT orders_customer FOREIGN KEY (customer_id)
        REFERENCES customers (id) ON DELETE CASCADE,
    CHECK (total >= 0),
    CHECK (total < 1000000)
);
CREATE INDEX orders_by_customer ON orders USING hash (customer_id);
CREATE INDEX orders_by_date ON orders (placed_at, status);

CREATE TABLE order_items (
    tenant_id uuid NOT NULL,
    order_no bigint NOT NULL,
    line smallint NOT NULL,
    note varchar(200),
    PRIMARY KEY (tenant_id, order_no, line),
    CONSTRAINT items_order FOREIGN KEY (tenant_id, order_no)
        REFERENCES orders (tenant_id, order_no)
);

CREATE VIEW open_orders AS SELECT order_no, status FROM orders;
`;

let source: Diagram;

const tableOf = (diagram: Diagram, name: string): DBTable =>
    diagram.tables!.find((table) => table.name === name)!;

const fieldOf = (diagram: Diagram, table: string, name: string): DBField =>
    tableOf(diagram, table).fields.find((field) => field.name === name)!;

const edit = async (
    change: (dbml: string) => string,
    { inline = false, of = source }: { inline?: boolean; of?: Diagram } = {}
): Promise<Diagram> => {
    const { dbml } = exportDiagramDBML(of, { inline });
    const edited = change(dbml);
    expect(edited).not.toBe(dbml);
    const { diagram } = await applyDBMLText({
        sourceDiagram: of,
        dbml: edited,
        databaseType: of.databaseType,
    });
    return diagram;
};

/** Changes the block of one table in the text */
const inTable =
    (name: string, change: (block: string) => string) =>
    (dbml: string): string =>
        dbml.replace(
            new RegExp(`Table "public"\\."${name}" \\{.*?\\n\\}`, 's'),
            change
        );

/** The source with one table replaced */
const withTable = (name: string, changes: Partial<DBTable>): Diagram => ({
    ...source,
    tables: source.tables!.map((table) =>
        table.name === name ? { ...table, ...changes } : table
    ),
});

beforeEach(async () => {
    const diagram = await sqlImportToDiagram({
        sqlContent: SQL,
        sourceDatabaseType: DatabaseType.POSTGRESQL,
        targetDatabaseType: DatabaseType.POSTGRESQL,
    });
    source = {
        ...diagram,
        tables: diagram.tables!.map((table, i) => ({
            ...table,
            x: 40 + i * 400,
            y: 10 * i,
            color: `#00000${i}`,
            order: i,
        })),
    };
});

describe('text that was not changed', () => {
    it.each([false, true])(
        'leaves everything as it is (inline references: %s)',
        async (inline) => {
            const orders = tableOf(source, 'orders');
            const customers = tableOf(source, 'customers');
            const view = tableOf(source, 'open_orders');
            const [relationship] = source.relationships!;
            const field = {
                ...orders.fields[0],
                primaryKey: false,
                unique: false,
            };
            // What DBML has no way to show
            const complex: Diagram = {
                ...withTable('orders', {
                    fields: [
                        { ...field, id: generateId(), name: '' },
                        ...orders.fields.map((existing) =>
                            existing.name === 'total'
                                ? { ...existing, check: 'total <> 13' }
                                : existing
                        ),
                        { ...field, id: generateId(), name: 'total' },
                        { ...field, id: generateId(), name: '' },
                    ],
                    checkConstraints: [
                        {
                            id: generateId(),
                            expression: "note <> '`'",
                            createdAt: 1,
                        },
                        ...orders.checkConstraints!,
                        { id: generateId(), expression: 'a <', createdAt: 1 },
                    ],
                    indexes: [
                        ...orders.indexes,
                        // Repeats the key
                        {
                            id: generateId(),
                            name: 'orders_key_index',
                            unique: true,
                            createdAt: 1,
                            fieldIds: orders.indexes.find(
                                (index) => index.isPrimaryKey
                            )!.fieldIds,
                        },
                        {
                            id: generateId(),
                            name: '',
                            unique: false,
                            createdAt: 1,
                            fieldIds: [
                                orders.fields[2].id,
                                orders.fields[2].id,
                            ],
                        },
                    ],
                    expanded: true,
                    width: 337,
                }),
                relationships: [
                    ...source.relationships!,
                    {
                        ...relationship,
                        id: generateId(),
                        name: 'second_between_the_same_columns',
                        onDelete: null,
                    },
                    {
                        ...relationship,
                        id: generateId(),
                        name: 'to_a_view',
                        targetTableId: view.id,
                        targetFieldId: view.fields[0].id,
                    },
                ],
            };
            complex.tables!.push(
                { ...customers, id: generateId(), fields: [], order: 7 },
                {
                    ...customers,
                    id: generateId(),
                    order: 8,
                    indexes: [],
                    fields: customers.fields.map((existing) => ({
                        ...existing,
                        id: generateId(),
                    })),
                }
            );

            const { diagram } = await applyDBMLText({
                sourceDiagram: complex,
                dbml: exportDiagramDBML(complex, { inline }).dbml,
                databaseType: DatabaseType.POSTGRESQL,
            });
            expect(diagram).toEqual(complex);
        }
    );

    it('stays as it is with a comment, other spaces and another case', async () => {
        const result = await edit((dbml) =>
            dbml
                .replace(/^Table /gm, '// my note\n\n  TABLE ')
                .replace(/\bint\b/g, 'INT')
        );
        expect(result).toEqual(source);
    });
});

describe('columns', () => {
    it('changes only the property that was edited', async () => {
        const result = await edit((dbml) =>
            dbml.replace("default: `'nobody'::text`", "default: 'somebody'")
        );
        const expected = structuredClone(source);
        fieldOf(expected, 'customers', 'full_name').default = "'somebody'";
        expect(result).toEqual(expected);
        expect(fieldOf(result, 'customers', 'full_name').collation).toBe('C');
    });

    it('adds a column at its place and removes one with its index', async () => {
        const result = await edit((dbml) =>
            dbml
                .replace(/ *"placed_at".*\n/, '')
                .replace(/.*orders_by_date.*\n/, '')
                .replace(/( *"status".*\n)/, '$1  "paid" boolean [not null]\n')
        );
        const orders = tableOf(result, 'orders');
        expect(orders.fields.map(({ name }) => name)).toEqual([
            'tenant_id',
            'order_no',
            'customer_id',
            'status',
            'paid',
            'total',
        ]);
        expect(fieldOf(result, 'orders', 'paid')).toMatchObject({
            type: { id: 'boolean', name: 'boolean' },
            nullable: false,
        });
        expect(orders.indexes.map(({ name }) => name)).toEqual([
            'orders_key',
            'orders_by_customer',
        ]);
    });

    it('keeps the id of a renamed column, with its indexes and relationships', async () => {
        const result = await edit((dbml) =>
            dbml.replace(/customer_id/g, 'buyer_id')
        );
        const field = fieldOf(result, 'orders', 'buyer_id');
        const before = fieldOf(source, 'orders', 'customer_id');
        expect(field).toEqual({ ...before, name: 'buyer_id' });
        expect(result.relationships).toEqual(source.relationships);
        expect(tableOf(result, 'orders').indexes).toEqual(
            tableOf(source, 'orders').indexes
        );
    });

    it('sees another column where name and type are different', async () => {
        const result = await edit((dbml) =>
            dbml.replace('"country" char(2)', '"region" int')
        );
        const region = fieldOf(result, 'customers', 'region');
        expect(region.id).not.toBe(fieldOf(source, 'customers', 'country').id);
        expect(region.type.id).toBe('int');
    });

    it('takes over a type with its size, and only when it was changed', async () => {
        const result = await edit((dbml) =>
            dbml
                .replace('"note" varchar(200)', '"note" text')
                .replace('"total" numeric(10,2)', '"total" numeric(12,4)[]')
        );
        const note = fieldOf(result, 'order_items', 'note');
        expect(note.type).toEqual({ id: 'text', name: 'text' });
        expect(note).not.toHaveProperty('characterMaximumLength');
        expect(fieldOf(result, 'orders', 'total')).toEqual({
            ...fieldOf(source, 'orders', 'total'),
            precision: 12,
            scale: 4,
            isArray: true,
        });
    });

    it('removes a default and a note, and changes the settings', async () => {
        const result = await edit((dbml) =>
            dbml
                .replace("default: `'nobody'::text`", 'not null')
                .replace(", note: 'Only one each'", '')
                .replace('"country" char(2)', '"country" char(2) [unique]')
        );
        const name = fieldOf(result, 'customers', 'full_name');
        expect(name.default).toBeUndefined();
        expect(name.nullable).toBe(false);
        const email = fieldOf(result, 'customers', 'email');
        expect(email.comments).toBeUndefined();
        expect(email.unique).toBe(true);
        expect(fieldOf(result, 'customers', 'country').unique).toBe(true);
    });

    it('takes over another order of the columns', async () => {
        const result = await edit((dbml) =>
            dbml.replace(/( *"email".*\n)( *"full_name".*\n)/, '$2$1')
        );
        const before = tableOf(source, 'customers').fields;
        expect(tableOf(result, 'customers').fields).toEqual([
            before[0],
            before[2],
            before[1],
            before[3],
        ]);
    });
});

describe('tables', () => {
    it('does not add a schema that the diagram does not have', async () => {
        const without = withTable('customers', { schema: undefined });
        const result = await edit(
            (dbml) => dbml.replace('"country" char(2)', '"country" char(3)'),
            { of: without }
        );
        const { schema, fields } = tableOf(result, 'customers');
        expect(schema).toBeUndefined();
        expect(fields[3].characterMaximumLength).toBe('3');
    });

    it('moves a table to another schema with its relationships', async () => {
        const result = await edit((dbml) =>
            dbml.replace(/"public"\."customers"/g, '"crm"."customers"')
        );
        expect(tableOf(result, 'customers')).toEqual({
            ...tableOf(source, 'customers'),
            schema: 'crm',
        });
        const customers = tableOf(source, 'customers').id;
        const [relationship] = result.relationships!.filter(
            ({ name }) => name === 'orders_customer'
        );
        expect(
            relationship.sourceTableId === customers
                ? relationship.sourceSchema
                : relationship.targetSchema
        ).toBe('crm');
    });

    it('keeps every table when all of them get a prefix', async () => {
        const result = await edit((dbml) =>
            dbml.replace(
                /"(customers|orders|order_items)"/g,
                (_, name) => `"app_${name}"`
            )
        );
        expect(result.tables).toEqual(
            source.tables!.map((table) =>
                table.isView ? table : { ...table, name: `app_${table.name}` }
            )
        );
        expect(result.relationships).toEqual(source.relationships);
    });

    it('takes over a header colour, a note and a removed note', async () => {
        const result = await edit((dbml) =>
            dbml
                .replace(
                    'Table "public"."orders" {',
                    `Table "public"."orders" [headercolor: #ff0000] {
  Note: 'What they bought'
`
                )
                .replace(/ *Note: 'People who buy'\n/, '')
        );
        expect(tableOf(result, 'orders')).toMatchObject({
            color: '#ff0000',
            comments: 'What they bought',
        });
        expect(tableOf(result, 'customers')).toMatchObject({
            color: tableOf(source, 'customers').color,
        });
        expect(tableOf(result, 'customers').comments).toBeUndefined();
    });

    it('puts tables in the order of the text, and views behind the table before them', async () => {
        const names = ({ tables }: Diagram) => tables!.map(({ name }) => name);
        expect(names(source)).toEqual([
            'customers',
            'order_items',
            'orders',
            'open_orders',
        ]);
        const result = await edit((dbml) =>
            dbml.replace(
                /(?=Table "public"\."order_items")/,
                'Table countries {\n  code char(2) [pk]\n}\n\n'
            )
        );
        expect(names(result)).toEqual([
            'customers',
            'countries',
            'order_items',
            'orders',
            'open_orders',
        ]);
        expect(result.tables!.map(({ order }) => order)).toEqual([
            0, 1, 2, 3, 4,
        ]);
        expect(tableOf(result, 'countries')).toMatchObject({
            schema: 'public',
            isView: false,
        });
    });
});

describe('indexes and keys', () => {
    it('changes what was edited of an index', async () => {
        const result = await edit((dbml) =>
            dbml
                .replace('orders_by_customer', 'by_customer')
                .replace(
                    '(placed_at, status) [',
                    "(placed_at, total) [unique, note: 'Slow', "
                )
        );
        const [key, byCustomer, byDate] = tableOf(source, 'orders').indexes;
        expect(tableOf(result, 'orders').indexes).toEqual([
            key,
            { ...byCustomer, name: 'by_customer' },
            {
                ...byDate,
                fieldIds: [
                    fieldOf(source, 'orders', 'placed_at').id,
                    fieldOf(source, 'orders', 'total').id,
                ],
                unique: true,
                comments: 'Slow',
            },
        ]);
    });

    it('keeps the name of an index when it is taken out of the text', async () => {
        const result = await edit((dbml) =>
            dbml.replace(/, name: "orders_by_customer"/, '')
        );
        expect(result).toEqual(source);
    });

    it('adds an index on columns that were there before', async () => {
        const result = await edit((dbml) =>
            dbml.replace('"country" char(2)\n', '$&  Indexes { country }\n')
        );
        expect(tableOf(result, 'customers').indexes.at(-1)).toMatchObject({
            name: 'idx_customers_country',
            fieldIds: [fieldOf(source, 'customers', 'country').id],
            unique: false,
        });
    });

    it('keeps name and column order of a key until they are changed', async () => {
        const keyOf = (diagram: Diagram) =>
            tableOf(diagram, 'orders').indexes[0];
        const ids = ['order_no', 'tenant_id'].map(
            (name) => fieldOf(source, 'orders', name).id
        );
        expect(keyOf(source)).toMatchObject({
            name: 'orders_key',
            fieldIds: ids,
        });

        const reordered = await edit((dbml) =>
            dbml.replace(
                '(order_no, tenant_id) [pk',
                '(tenant_id, order_no) [pk'
            )
        );
        expect(keyOf(reordered)).toEqual({
            ...keyOf(source),
            fieldIds: [...ids].reverse(),
        });

        const withoutKey = (dbml: string) =>
            dbml
                .replace(/ *\(order_no, tenant_id\) \[pk.*\n/, '')
                .replace(/Ref "items_order".*\n/, '');
        const single = await edit((dbml) =>
            inTable('orders', (block) =>
                block.replace('"order_no" bigint [', '$&pk, ')
            )(withoutKey(dbml))
        );
        expect(keyOf(single)).toEqual({
            ...keyOf(source),
            fieldIds: [ids[0]],
        });
        expect(fieldOf(single, 'orders', 'tenant_id').primaryKey).toBe(false);

        const none = await edit(withoutKey);
        expect(tableOf(none, 'orders').indexes.map(({ name }) => name)).toEqual(
            ['orders_by_customer', 'orders_by_date']
        );
    });
});

describe('checks', () => {
    it('keeps the id of a check that was changed and of the others', async () => {
        const [first, second] = tableOf(source, 'orders').checkConstraints!;
        const result = await edit((dbml) =>
            dbml.replace('total >= 0', 'total >= 1')
        );
        expect(tableOf(result, 'orders').checkConstraints).toEqual([
            { ...first, expression: 'total >= 1' },
            second,
        ]);
    });

    it('adds and removes checks', async () => {
        const [, second] = tableOf(source, 'orders').checkConstraints!;
        const result = await edit((dbml) =>
            dbml
                .replace(/ *`total >= 0`\n/, '')
                .replace(/( *`total < 1000000`\n)/, '$1    `total <> 5`\n')
                .replace('"country" char(2)', "$& [check: `country <> ''`]")
        );
        const checks = tableOf(result, 'orders').checkConstraints!;
        expect(checks[0]).toEqual(second);
        expect(checks[1].expression).toBe('total <> 5');
        expect(
            tableOf(result, 'customers').checkConstraints?.map(
                ({ expression }) => expression
            )
        ).toEqual(["country <> ''"]);
    });
});

describe('enums', () => {
    const typeOf = (diagram: Diagram, name: string) =>
        diagram.customTypes!.find((type) => type.name === name);

    it('changes the values and keeps what is not in the text', async () => {
        const result = await edit((dbml) =>
            dbml.replace('"it\'s paid"', '"it\'s paid"\n    "sent"')
        );
        expect(typeOf(result, 'order_status')).toEqual({
            ...typeOf(source, 'order_status'),
            values: ['new', "it's paid", 'sent'],
        });
        expect(typeOf(result, 'parcel')).toEqual(typeOf(source, 'parcel'));
        expect(typeOf(result, 'empty_status')).toEqual(
            typeOf(source, 'empty_status')
        );
        expect(result.tables).toEqual(source.tables);
    });

    it('renames an enum wherever it is used', async () => {
        const result = await edit((dbml) =>
            dbml.replace(/"?order_status"?/g, '"state"')
        );
        expect(typeOf(result, 'state')?.id).toBe(
            typeOf(source, 'order_status')?.id
        );
        expect(typeOf(result, 'order_status')).toBeUndefined();
        expect(typeOf(result, 'parcel')?.fields?.[0].type).toBe('state');
        expect(fieldOf(result, 'orders', 'status').type).toEqual({
            id: 'state',
            name: 'state',
        });
        // A view is not in the text
        expect(fieldOf(result, 'open_orders', 'status').type.name).toBe(
            'state'
        );
    });

    it('adds one behind the others and removes one', async () => {
        const result = await edit((dbml) =>
            dbml
                .replace(/Enum "public"\."order_status" \{[^}]*\}\n\n/, '')
                .replace(/"?order_status"?/g, 'text')
                .concat('\nEnum size {\n  small\n  large\n}\n')
        );
        expect(typeOf(result, 'order_status')).toBeUndefined();
        expect(typeOf(result, 'size')).toMatchObject({
            kind: DBCustomTypeKind.enum,
            values: ['small', 'large'],
        });
        const orders = result.customTypes!.map(({ order }) => order ?? 0);
        expect(Math.max(...orders)).toBe(typeOf(result, 'size')?.order);
        expect(new Set(orders).size).toBe(orders.length);
    });
});

describe('relationships', () => {
    const named = (diagram: Diagram, name: string) =>
        diagram.relationships!.filter((row) => row.name === name);

    it('keeps names, which references in a column line do not show', async () => {
        const { dbml } = exportDiagramDBML(source, { inline: true });
        expect(dbml).not.toContain('"items_order_2"');
        const result = await edit(
            (text) => text.replace('"country" char(2)', '"country" char(3)'),
            { inline: true }
        );
        expect(result.relationships).toEqual(source.relationships);
    });

    it('changes the name, the actions and the cardinality', async () => {
        const [before] = named(source, 'orders_customer');
        const customers = tableOf(source, 'customers').id;
        const result = await edit((dbml) =>
            dbml.replace(
                /Ref "orders_customer":(.*) < (.*) \[delete: cascade\]/,
                'Ref "bought_by":$1 - $2 [update: restrict]'
            )
        );
        const [after] = named(result, 'bought_by');
        const expected = {
            ...before,
            name: 'bought_by',
            sourceCardinality: 'one',
            targetCardinality: 'one',
            onUpdate: 'restrict',
        };
        delete expected.onDelete;
        expect(after).toEqual(expected);
        expect([before.sourceTableId, before.targetTableId]).toContain(
            customers
        );
        expect(named(result, 'orders_customer')).toEqual([]);
    });

    it('recognizes a reference that was turned around', async () => {
        const [before] = named(source, 'orders_customer');
        const result = await edit((dbml) =>
            dbml.replace(
                /Ref "orders_customer":(.*) < (.*) \[/,
                'Ref "orders_customer": $2 > $1 ['
            )
        );
        expect(named(result, 'orders_customer')).toEqual([before]);

        const manyToMany = await edit((dbml) =>
            dbml.replace(
                /Ref "orders_customer":(.*) < (.*) \[/,
                'Ref "orders_customer": $2 < $1 ['
            )
        );
        expect(named(manyToMany, 'orders_customer')).toEqual([
            {
                ...before,
                sourceCardinality: before.targetCardinality,
                targetCardinality: before.sourceCardinality,
            },
        ]);
    });

    it('treats the columns of a composite key as one', async () => {
        expect(named(source, 'items_order')).toHaveLength(2);
        const renamed = await edit((dbml) =>
            dbml.replace(
                /Ref "items_order":(.*)/,
                'Ref "belongs_to":$1 [delete: cascade]'
            )
        );
        expect(named(renamed, 'belongs_to')).toEqual(
            named(source, 'items_order').map((row) => ({
                ...row,
                name: 'belongs_to',
                onDelete: 'cascade',
            }))
        );

        const removed = await edit((dbml) =>
            dbml.replace(/Ref "items_order".*\n/, '')
        );
        expect(removed.relationships).toEqual(named(source, 'orders_customer'));
    });

    it('adds one between tables that were there before', async () => {
        const result = await edit(
            (dbml) =>
                dbml.replace(
                    '"line" smallint [',
                    '"line" smallint [ref: > "public"."customers"."id", '
                ),
            { inline: true }
        );
        expect(result.relationships).toHaveLength(4);
        const added = result.relationships!.at(-1)!;
        const line = fieldOf(source, 'order_items', 'line').id;
        const id = fieldOf(source, 'customers', 'id').id;
        expect([added.sourceFieldId, added.targetFieldId].sort()).toEqual(
            [line, id].sort()
        );
        expect([added.sourceTableId, added.targetTableId].sort()).toEqual(
            ['order_items', 'customers']
                .map((name) => tableOf(source, name).id)
                .sort()
        );
        expect(
            added.sourceFieldId === line
                ? [added.sourceCardinality, added.targetCardinality]
                : [added.targetCardinality, added.sourceCardinality]
        ).toEqual(['many', 'one']);
        expect([added.sourceSchema, added.targetSchema]).toEqual([
            'public',
            'public',
        ]);
    });

    it('gives an added one a name of its own', async () => {
        const [existing] = named(source, 'orders_customer');
        // The name that a reference between these columns would get
        const taken = 'customers_id_orders_total';
        const of: Diagram = {
            ...source,
            relationships: source.relationships!.map((row) =>
                row === existing ? { ...row, name: taken } : row
            ),
        };
        const result = await edit(
            (dbml) =>
                dbml.replace(
                    '"total" numeric(10,2) [',
                    '"total" numeric(10,2) [ref: > "public"."customers"."id", '
                ),
            { inline: true, of }
        );
        expect(named(result, taken)).toEqual([{ ...existing, name: taken }]);
        expect(result.relationships).toHaveLength(4);
        expect(result.relationships!.at(-1)!.name).toBe(`${taken}_2`);
    });

    it('removes relationships together with a table, also those the text does not show', async () => {
        const customers = tableOf(source, 'customers');
        const view = tableOf(source, 'open_orders');
        const [existing] = named(source, 'orders_customer');
        const of: Diagram = {
            ...source,
            relationships: [
                ...source.relationships!,
                {
                    ...existing,
                    id: generateId(),
                    name: 'view_to_customers',
                    sourceTableId: view.id,
                    sourceFieldId: view.fields[0].id,
                    targetTableId: customers.id,
                    targetFieldId: customers.fields[0].id,
                },
            ],
        };
        const result = await edit(
            (dbml) =>
                dbml
                    .replace(/Table "public"\."customers" \{[^}]*\}\n\n/, '')
                    .replace(/Ref "orders_customer".*\n/, ''),
            { of }
        );
        expect(tableOf(result, 'customers')).toBeUndefined();
        expect(result.relationships).toEqual(named(source, 'items_order'));
    });
});
