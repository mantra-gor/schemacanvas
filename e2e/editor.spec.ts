import type { Locator, Page } from '@playwright/test';
import {
    canvasTool,
    centerOf,
    chooseMenu,
    clickEmptySpot,
    column,
    columnOnCanvas,
    createDiagram,
    diagram,
    diagramIsOpen,
    dragAlong,
    expect,
    expectStored,
    inspector,
    openDiagram,
    relationshipsOnCanvas,
    selectTables,
    shopDiagram,
    statusBar,
    storeDiagrams,
    table,
    tableOnCanvas,
    tablesOnCanvas,
    test,
    type Point,
    type TestCustomType,
} from './support';

/** Adds a table with the tools of the canvas and names it in its properties */
const addTable = async (page: Page, name: string): Promise<Locator> => {
    await canvasTool(page, 'New table').click();
    const panel = inspector(page);
    const nameField = panel.getByRole('textbox', {
        name: 'Table',
        exact: true,
    });
    await expect(nameField).toHaveValue(/^table_\d+$/);
    await nameField.fill(name);
    await nameField.press('Enter');
    await expect(tableOnCanvas(page, name)).toBeVisible();
    return panel;
};

const listOf = (panel: Locator, name: 'Columns' | 'Indexes'): Locator =>
    panel.getByRole('list', { name, exact: true });

const columnRow = (panel: Locator, index: number): Locator =>
    listOf(panel, 'Columns').getByRole('listitem').nth(index);

/** Types into the type selector and takes what it offers first */
const chooseType = async (page: Page, selector: Locator, type: string) => {
    await selector.click();
    await page.keyboard.type(type);
    await expect(page.getByRole('option', { selected: true })).toHaveText(type);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('option')).toHaveCount(0);
    await expect(selector).toHaveText(type);
};

const addColumn = async (
    page: Page,
    panel: Locator,
    name: string,
    type: string
) => {
    const count = await listOf(panel, 'Columns').getByRole('listitem').count();
    await panel.getByRole('button', { name: 'Add column' }).click();
    const row = columnRow(panel, count);
    // The name is ready to be typed
    await expect(row.getByRole('textbox', { name: 'Name' })).toBeFocused();
    await page.keyboard.type(name);
    await chooseType(page, row.getByRole('combobox', { name: 'Type' }), type);
};

/** The middle of a relationship line on the screen */
const middleOf = (relationship: Locator): Promise<Point> =>
    relationship
        .locator('.react-flow__edge-interaction')
        .evaluate((element) => {
            const path = element as unknown as SVGPathElement;
            const point = path.getPointAtLength(path.getTotalLength() / 2);
            const { a, d, e, f } = path.getScreenCTM()!;
            return { x: point.x * a + e, y: point.y * d + f };
        });

test('a new user builds two tables column by column', async ({ page }) => {
    await createDiagram(page, 'PostgreSQL');
    const start = page.getByRole('region', { name: 'Start your diagram' });
    await expect(start).toBeVisible();

    const panel = await addTable(page, 'customers');
    await expect(start).toHaveCount(0);
    await addColumn(page, panel, 'email', 'varchar(80)');
    await addColumn(page, panel, 'balance', 'numeric(12, 2)');

    // Email: required, unique, with a default
    const email = columnRow(panel, 1);
    await email.getByRole('button', { name: 'Nullable' }).click();
    await email.getByRole('button', { name: 'Column attributes' }).click();
    await email.getByRole('checkbox', { name: 'Unique' }).click();
    const defaultValue = email.getByRole('textbox', { name: 'Default value' });
    await defaultValue.fill("'nobody@example.com'");
    await defaultValue.press('Enter');

    await expect(columnOnCanvas(page, 'customers', 'email')).toContainText(
        'varchar(80)'
    );
    await expect(columnOnCanvas(page, 'customers', 'balance')).toContainText(
        'numeric(12, 2)?'
    );

    await addTable(page, 'orders');
    await expect(tablesOnCanvas(page)).toHaveCount(2);

    await expectStored(page, ({ tables }) => {
        expect(tables.map(({ name }) => name).sort()).toEqual([
            'customers',
            'orders',
        ]);
        const [id, email, balance] = tables.find(
            ({ name }) => name === 'customers'
        )!.fields;
        expect(id).toMatchObject({ name: 'id', primaryKey: true });
        expect(email).toMatchObject({
            name: 'email',
            type: { id: 'varchar' },
            characterMaximumLength: '80',
            nullable: false,
            unique: true,
            default: "'nobody@example.com'",
        });
        expect(balance).toMatchObject({
            name: 'balance',
            type: { id: 'numeric' },
            precision: 12,
            scale: 2,
            nullable: true,
        });
    });
});

test('a primary key of two columns and a named unique index', async ({
    page,
}) => {
    await openDiagram(page, shopDiagram());
    await selectTables(page, 'order_items');
    const panel = inspector(page);

    // Second column of the key
    const second = columnRow(panel, 1);
    await second.getByRole('button', { name: 'Primary key' }).click();
    await expect(
        second.getByRole('button', { name: 'Nullable' })
    ).toBeDisabled();
    await expectStored(page, ({ tables }) => {
        const { fields } = tables.find(({ id }) => id === 'order_items')!;
        expect(fields.map((field) => field.primaryKey)).toEqual([true, true]);
        expect(fields.map((field) => field.nullable)).toEqual([false, false]);
        // Each column alone may repeat
        expect(fields.map((field) => field.unique)).toEqual([false, false]);
    });

    await panel.getByRole('tab', { name: /^Indexes/ }).click();
    await panel.getByRole('button', { name: 'Add index' }).click();
    // The columns are ready to be chosen
    await page.getByRole('option', { name: 'order_id' }).click();
    await page.keyboard.press('Escape');
    const index = listOf(panel, 'Indexes').getByRole('listitem').last();
    await index.getByRole('checkbox', { name: 'Unique' }).click();
    const name = index.getByRole('textbox', { name: 'Name' });
    await name.fill('one_line_per_order');
    await name.press('Enter');

    await expectStored(page, ({ tables }) => {
        const { indexes } = tables.find(({ id }) => id === 'order_items')!;
        expect(indexes.filter((index) => !index.isPrimaryKey)).toMatchObject([
            {
                name: 'one_line_per_order',
                unique: true,
                fieldIds: ['order_items.order_id'],
            },
        ]);
    });
});

test('a relationship drawn from column to column', async ({ page }) => {
    await openDiagram(page, shopDiagram({ relationships: [] }));

    const from = columnOnCanvas(page, 'customers', 'id');
    const to = columnOnCanvas(page, 'orders', 'customer_id');
    await from.hover();
    await expect(from.locator('.react-flow__handle-right')).toBeVisible();
    const { x, width, y, height } = (await from.boundingBox())!;
    await dragAlong(
        page,
        { x: x + width, y: y + height / 2 },
        await centerOf(to)
    );

    await expect(relationshipsOnCanvas(page)).toHaveCount(1);
    await expectStored(page, ({ relationships }) =>
        expect(relationships).toMatchObject([
            {
                sourceFieldId: 'customers.id',
                targetFieldId: 'orders.customer_id',
                sourceCardinality: 'one',
                targetCardinality: 'many',
            },
        ])
    );

    // The panel with its properties edits the same relationship
    const middle = await middleOf(relationshipsOnCanvas(page).first());
    await page.mouse.click(middle.x, middle.y);
    const panel = inspector(page);
    await panel.getByText('One to one', { exact: true }).click();
    await panel.getByRole('combobox', { name: 'On delete' }).click();
    await page.getByRole('option', { name: /cascade/i }).click();
    await expectStored(page, ({ relationships }) =>
        expect(relationships).toMatchObject([
            {
                sourceCardinality: 'one',
                targetCardinality: 'one',
                onDelete: 'cascade',
            },
        ])
    );
});

test('the relationship editor on the canvas', async ({ page }) => {
    await openDiagram(page, shopDiagram());
    const middle = await middleOf(relationshipsOnCanvas(page).first());
    await page.mouse.dblclick(middle.x, middle.y);
    const editor = page.getByRole('dialog', { name: 'Edit relationship' });
    await editor.getByRole('button', { name: 'Many to many' }).click();
    await expectStored(page, ({ relationships }) =>
        expect(
            relationships.filter(
                ({ sourceCardinality, targetCardinality }) =>
                    sourceCardinality === 'many' && targetCardinality === 'many'
            )
        ).toHaveLength(1)
    );
    await editor.getByRole('button', { name: 'Delete relationship' }).click();
    await expect(relationshipsOnCanvas(page)).toHaveCount(1);
});

test('the type selector offers the types of the database', async ({ page }) => {
    await createDiagram(page, 'MySQL');
    const panel = await addTable(page, 'prices');
    await addColumn(page, panel, 'amount', 'int unsigned');

    const selector = panel.getByRole('combobox', { name: 'Type' }).last();
    await selector.click();
    const options = page.getByRole('option');
    for (const label of ['varchar(n)', 'decimal(p, s)', 'datetime', 'json']) {
        await expect(options.filter({ hasText: label }).first()).toBeAttached();
    }
    // A PostgreSQL type
    await expect(options.filter({ hasText: 'jsonb' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(options).toHaveCount(0);

    await chooseType(page, selector, 'varchar(30)');
    await expect(columnOnCanvas(page, 'prices', 'amount')).toContainText(
        'varchar(30)'
    );
});

test('a view', async ({ page }) => {
    await openDiagram(page, shopDiagram());
    await canvasTool(page, 'New view').click();
    await expect(tablesOnCanvas(page)).toHaveCount(4);
    await expect(inspector(page)).toContainText('View');
    await expectStored(page, ({ tables }) =>
        expect(tables.filter(({ isView }) => isView)).toHaveLength(1)
    );
});

test('undo and redo, by keyboard and in the toolbar', async ({ page }) => {
    await openDiagram(page, shopDiagram());
    const toolbar = statusBar(page);
    const undo = toolbar.getByRole('button', { name: 'Undo' });
    const redo = toolbar.getByRole('button', { name: 'Redo' });
    await expect(undo).toBeDisabled();

    await selectTables(page, 'orders');
    await page.keyboard.press('Delete');
    await expect(tablesOnCanvas(page)).toHaveCount(2);
    await expect(relationshipsOnCanvas(page)).toHaveCount(0);

    // One step brings back the table and both of its relationships
    await page.keyboard.press('ControlOrMeta+z');
    await expect(tablesOnCanvas(page)).toHaveCount(3);
    await expect(relationshipsOnCanvas(page)).toHaveCount(2);
    await expect(undo).toBeDisabled();

    await page.keyboard.press('ControlOrMeta+Shift+z');
    await expect(tablesOnCanvas(page)).toHaveCount(2);
    await expect(redo).toBeDisabled();
    await undo.click();
    await expect(tablesOnCanvas(page)).toHaveCount(3);
    await redo.click();
    await expect(tablesOnCanvas(page)).toHaveCount(2);
    await expectStored(page, ({ tables, relationships }) => {
        expect(tables).toHaveLength(2);
        expect(relationships).toHaveLength(0);
    });
});

test('copy, paste and duplicate tables with their relationship', async ({
    page,
}) => {
    await openDiagram(page, shopDiagram());
    await selectTables(page, 'customers', 'orders');
    await page.keyboard.press('ControlOrMeta+c');
    await clickEmptySpot(page);
    await page.keyboard.press('ControlOrMeta+v');
    await expect(tablesOnCanvas(page)).toHaveCount(5);
    await expect(tableOnCanvas(page, 'customers_copy')).toBeVisible();
    await expect(tableOnCanvas(page, 'orders_copy')).toBeVisible();
    await expect(relationshipsOnCanvas(page)).toHaveCount(3);

    // What was pasted is selected now
    await page.keyboard.press('ControlOrMeta+d');
    await expect(tablesOnCanvas(page)).toHaveCount(7);
    await expect(relationshipsOnCanvas(page)).toHaveCount(4);

    await expectStored(page, ({ tables, relationships }) => {
        const copy = tables.find(({ name }) => name === 'orders_copy')!;
        const original = tables.find(({ name }) => name === 'orders')!;
        expect(copy.id).not.toBe(original.id);
        expect(copy.fields.map(({ name }) => name)).toEqual([
            'id',
            'customer_id',
        ]);
        expect(
            relationships.some(
                ({ targetFieldId }) => targetFieldId === copy.fields[1].id
            )
        ).toBe(true);
    });
});

test('a copied table brings its enum type along', async ({ page }) => {
    const orders = table('orders', [
        column('orders', 'id', 'bigint', { primaryKey: true }),
        column('orders', 'status', 'order_status'),
    ]);
    const status: TestCustomType = {
        id: 'status',
        schema: 'public',
        name: 'order_status',
        kind: 'enum',
        values: ['new', 'paid', 'shipped'],
    };
    const source = diagram({ tables: [orders], customTypes: [status] });
    const target = diagram({
        id: 'other-diagram',
        tables: [table('customers', [column('customers', 'id')])],
    });
    await storeDiagrams(page, source, target);
    await page.goto(`/schemadesign/diagrams/${source.id}`);
    await diagramIsOpen(page, source);

    await selectTables(page, 'orders');
    await page.keyboard.press('ControlOrMeta+c');
    await page.keyboard.press('ControlOrMeta+v');
    await expect(columnOnCanvas(page, 'orders_copy', 'status')).toContainText(
        'order_status'
    );
    await expectStored(page, ({ tables, customTypes }) => {
        expect(tables).toHaveLength(2);
        expect(customTypes).toHaveLength(1);
    });

    await page.goto(`/schemadesign/diagrams/${target.id}`);
    await diagramIsOpen(page, target);
    await clickEmptySpot(page);
    await page.keyboard.press('ControlOrMeta+v');
    await expect(columnOnCanvas(page, 'orders', 'status')).toContainText(
        'order_status'
    );
    await expectStored(page, ({ tables, customTypes }) => {
        expect(tables).toHaveLength(2);
        expect(customTypes).toMatchObject([
            { name: 'order_status', values: ['new', 'paid', 'shipped'] },
        ]);
    });
});

test('deletes several tables at once', async ({ page }) => {
    await openDiagram(page, shopDiagram());
    await selectTables(page, 'customers', 'order_items');
    await chooseMenu(page, 'Edit', /^Delete selected/);
    await expect(tablesOnCanvas(page)).toHaveCount(1);
    await expect(relationshipsOnCanvas(page)).toHaveCount(0);
    await expectStored(page, ({ tables, relationships }) => {
        expect(tables.map(({ name }) => name)).toEqual(['orders']);
        expect(relationships).toEqual([]);
    });
    await chooseMenu(page, 'Edit', /^Undo/);
    await expect(tablesOnCanvas(page)).toHaveCount(3);
    await expect(relationshipsOnCanvas(page)).toHaveCount(2);
});
