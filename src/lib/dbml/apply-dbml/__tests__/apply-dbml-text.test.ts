import { describe, expect, it } from 'vitest';
import { sqlImportToDiagram } from '@/lib/data/sql-import';
import { DatabaseType } from '@/lib/domain/database-type';
import type { Diagram } from '@/lib/domain/diagram';
import { exportDiagramDBML } from '@/lib/dbml/dbml-export/dbml-export';
import { applyDBMLText } from '../apply-dbml-text';
import { getTableDimensions } from '@/lib/domain/db-table';

const SQL = `
CREATE TABLE customers (id INT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE orders (
    id INT PRIMARY KEY,
    customer_id INT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    total NUMERIC(10, 2)
);
CREATE VIEW big_orders AS SELECT * FROM orders;
`;

const buildDiagram = async (): Promise<Diagram> => {
    const diagram = await sqlImportToDiagram({
        sqlContent: SQL,
        sourceDatabaseType: DatabaseType.POSTGRESQL,
        targetDatabaseType: DatabaseType.POSTGRESQL,
    });
    return {
        ...diagram,
        tables: diagram.tables?.map((table, index) => ({
            ...table,
            x: 100 + index * 300,
            y: 40 * index,
            color: '#ff6b8a',
            parentAreaId: table.name === 'orders' ? 'area-1' : null,
        })),
        areas: [
            {
                id: 'area-1',
                name: 'Sales',
                x: 0,
                y: 0,
                width: 900,
                height: 600,
                color: '#b067e9',
            },
        ],
        notes: [
            {
                id: 'note-1',
                content: 'Keep me',
                x: 10,
                y: 700,
                width: 200,
                height: 100,
                color: '#ffe374',
            },
        ],
    };
};

describe('applyDBMLText (live DBML editing)', () => {
    it('applies an edit while keeping layout, areas, notes and views', async () => {
        const source = await buildDiagram();
        const { dbml } = exportDiagramDBML(source);
        const edited = dbml.replace(
            '"name" text [not null]',
            '"name" text [not null]\n  "email" varchar(255)'
        );
        expect(edited).not.toBe(dbml);

        const { diagram: result } = await applyDBMLText({
            sourceDiagram: source,
            dbml: edited,
            databaseType: DatabaseType.POSTGRESQL,
        });

        const customers = result.tables?.find((t) => t.name === 'customers');
        const sourceCustomers = source.tables?.find(
            (t) => t.name === 'customers'
        );
        expect(customers?.fields.map((f) => f.name)).toEqual([
            'id',
            'name',
            'email',
        ]);
        expect(customers?.id).toBe(sourceCustomers?.id);
        expect(customers?.x).toBe(sourceCustomers?.x);
        expect(customers?.y).toBe(sourceCustomers?.y);
        expect(customers?.color).toBe('#ff6b8a');

        const orders = result.tables?.find((t) => t.name === 'orders');
        expect(orders?.parentAreaId).toBe('area-1');
        expect(result.areas).toEqual(source.areas);
        expect(result.notes).toEqual(source.notes);

        const view = result.tables?.find((t) => t.name === 'big_orders');
        expect(view?.isView).toBe(true);
        expect(result.dependencies).toHaveLength(1);
        expect(result.dependencies?.[0].dependentTableId).toBe(view?.id);

        expect(result.relationships).toHaveLength(1);
        expect(result.relationships?.[0].id).toBe(source.relationships?.[0].id);
        expect(result.relationships?.[0].onDelete).toBe('cascade');
    });

    it('applies a changed referential action', async () => {
        const source = await buildDiagram();
        const { dbml } = exportDiagramDBML(source);
        expect(dbml).toContain('delete: cascade');

        const { diagram: result } = await applyDBMLText({
            sourceDiagram: source,
            dbml: dbml.replace('delete: cascade', 'delete: set null'),
            databaseType: DatabaseType.POSTGRESQL,
        });

        expect(result.relationships?.[0].id).toBe(source.relationships?.[0].id);
        expect(result.relationships?.[0].onDelete).toBe('set null');
    });

    it('drops the dependency of a view whose source table was removed', async () => {
        const source = await buildDiagram();
        const { dbml } = exportDiagramDBML(source);
        const withoutOrders = dbml
            .replace(/Table "public"\."orders" \{[^}]*\}\n?/, '')
            .replace(/Ref[^\n]*\n?/g, '');

        const { diagram: result } = await applyDBMLText({
            sourceDiagram: source,
            dbml: withoutOrders,
            databaseType: DatabaseType.POSTGRESQL,
        });

        expect(result.tables?.map((t) => t.name).sort()).toEqual([
            'big_orders',
            'customers',
        ]);
        expect(result.dependencies).toEqual([]);
        expect(result.relationships).toEqual([]);
    });

    it('keeps id, position, colour, area and relationships of a renamed table', async () => {
        const source = await buildDiagram();
        const { dbml } = exportDiagramDBML(source);
        const renamed = dbml.replace(/"orders"/g, '"purchases"');
        expect(renamed).not.toBe(dbml);

        const { diagram: result } = await applyDBMLText({
            sourceDiagram: source,
            dbml: renamed,
            databaseType: DatabaseType.POSTGRESQL,
        });

        const sourceOrders = source.tables?.find((t) => t.name === 'orders');
        const purchases = result.tables?.find((t) => t.name === 'purchases');
        expect(result.tables?.some((t) => t.name === 'orders')).toBe(false);
        expect(purchases?.id).toBe(sourceOrders?.id);
        expect(purchases?.x).toBe(sourceOrders?.x);
        expect(purchases?.y).toBe(sourceOrders?.y);
        expect(purchases?.color).toBe(sourceOrders?.color);
        expect(purchases?.parentAreaId).toBe('area-1');
        expect(purchases?.fields.map((f) => f.id)).toEqual(
            sourceOrders?.fields.map((f) => f.id)
        );
        expect(result.relationships).toHaveLength(1);
        expect(result.relationships?.[0].id).toBe(source.relationships?.[0].id);
        const sourceRel = source.relationships?.[0];
        const rel = result.relationships?.[0];
        expect([rel?.sourceTableId, rel?.targetTableId]).toEqual([
            sourceRel?.sourceTableId,
            sourceRel?.targetTableId,
        ]);
        expect([rel?.sourceFieldId, rel?.targetFieldId]).toEqual([
            sourceRel?.sourceFieldId,
            sourceRel?.targetFieldId,
        ]);
    });

    it('keeps a table that is renamed and changed in the same edit', async () => {
        const source = await buildDiagram();
        const { dbml } = exportDiagramDBML(source);
        const edited = dbml
            .replace(/"orders"/g, '"purchases"')
            .replace(
                '"customer_id" int',
                '"customer_id" int\n  "paid" boolean'
            );
        expect(edited).toContain('"paid" boolean');

        const { diagram: result } = await applyDBMLText({
            sourceDiagram: source,
            dbml: edited,
            databaseType: DatabaseType.POSTGRESQL,
        });

        const orders = source.tables?.find((t) => t.name === 'orders');
        const purchases = result.tables?.find((t) => t.name === 'purchases');
        expect(purchases).toMatchObject({
            id: orders?.id,
            x: orders?.x,
            y: orders?.y,
            color: orders?.color,
            parentAreaId: 'area-1',
        });
        expect(purchases?.fields).toHaveLength(4);
        expect(result.tables).toHaveLength(3);
        expect(result.relationships?.[0].id).toBe(source.relationships?.[0].id);
    });

    it('does not guess when a removed table could be one of two new ones', async () => {
        const source = await buildDiagram();
        const { dbml } = exportDiagramDBML(source);
        const customers = dbml.match(
            /Table "public"\."customers" \{[^}]*\}/
        )![0];
        const edited = dbml
            .replace(/Ref[^\n]*\n?/g, '')
            .replace(
                customers,
                `${customers.replace('"customers"', '"people"')}\n\n${customers.replace('"customers"', '"clients"')}`
            );

        const { diagram: result } = await applyDBMLText({
            sourceDiagram: source,
            dbml: edited,
            databaseType: DatabaseType.POSTGRESQL,
        });

        const oldId = source.tables?.find((t) => t.name === 'customers')?.id;
        expect(
            result.tables?.filter((t) => ['people', 'clients'].includes(t.name))
        ).toHaveLength(2);
        expect(result.tables?.some((t) => t.id === oldId)).toBe(false);
    });

    it('places added tables clear of areas and notes', async () => {
        const source = await buildDiagram();
        source.notes![0].x = 1500;
        const { dbml } = exportDiagramDBML(source);

        const { diagram: result } = await applyDBMLText({
            sourceDiagram: source,
            dbml: `${dbml}\nTable "public"."invoices" {\n  "id" int [pk]\n}\n`,
            databaseType: DatabaseType.POSTGRESQL,
        });

        const invoices = result.tables?.find((t) => t.name === 'invoices');
        // The note ends at 1700, further right than every table and area.
        expect(invoices?.x).toBeGreaterThan(1700);
    });

    it('places added tables next to the existing ones without overlap', async () => {
        const source = await buildDiagram();
        const { dbml } = exportDiagramDBML(source);
        const added = `${dbml}\nTable "public"."invoices" {\n  "id" int [pk]\n}\nTable "public"."payments" {\n  "id" int [pk]\n  "amount" int\n}\n`;

        const { diagram: result } = await applyDBMLText({
            sourceDiagram: source,
            dbml: added,
            databaseType: DatabaseType.POSTGRESQL,
        });

        const sourceIds = new Set(source.tables?.map((t) => t.id));
        const tables = result.tables ?? [];
        const newTables = tables.filter((t) => !sourceIds.has(t.id));
        expect(newTables.map((t) => t.name).sort()).toEqual([
            'invoices',
            'payments',
        ]);
        const rect = (t: (typeof tables)[number]) => ({
            left: t.x,
            right: t.x + getTableDimensions(t).width,
            top: t.y,
            bottom: t.y + getTableDimensions(t).height,
        });
        for (const a of tables) {
            for (const b of tables) {
                if (a === b) continue;
                const ra = rect(a);
                const rb = rect(b);
                const overlap =
                    ra.left < rb.right &&
                    rb.left < ra.right &&
                    ra.top < rb.bottom &&
                    rb.top < ra.bottom;
                expect(overlap, `${a.name} overlaps ${b.name}`).toBe(false);
            }
        }
        // Existing tables did not move.
        for (const table of source.tables ?? []) {
            const after = tables.find((t) => t.id === table.id);
            expect([after?.x, after?.y]).toEqual([table.x, table.y]);
        }
    });

    it('rejects invalid DBML so the editor can mark the line', async () => {
        const source = await buildDiagram();
        await expect(
            applyDBMLText({
                sourceDiagram: source,
                dbml: 'Table a {\n  id int [pk\n}',
                databaseType: DatabaseType.POSTGRESQL,
            })
        ).rejects.toBeTruthy();
    });
});
