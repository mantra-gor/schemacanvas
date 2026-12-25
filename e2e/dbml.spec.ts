import type { Locator, Page } from '@playwright/test';
import {
    clickEmptySpot,
    column,
    columnOnCanvas,
    diagram,
    diagramIsOpen,
    dragAlong,
    expect,
    expectStored,
    explorer,
    headerOf,
    openDiagram,
    openTab,
    readDiagram,
    selectTables,
    shopDiagram,
    storeDiagrams,
    table,
    tableOnCanvas,
    tablesOnCanvas,
    test,
    type TestTable,
} from './support';

const shop = shopDiagram({ id: 'shop-diagram', name: 'Shop' });
const library = diagram({
    id: 'library-diagram',
    name: 'Library',
    tables: [
        table('books', [column('books', 'id', 'bigint', { primaryKey: true })]),
    ],
});

const inPanel = (page: Page, name: string): Locator =>
    explorer(page).getByRole('button', { name, exact: true });

const lineOf = (page: Page, text: string): Locator =>
    explorer(page)
        .locator('.monaco-editor .view-line')
        .filter({ hasText: text })
        .first();

const startEditing = async (page: Page) => {
    await openTab(page, 'Code');
    await expect(lineOf(page, 'Table "public"')).toBeVisible();
    await inPanel(page, 'Edit').click();
    await expect(inPanel(page, 'View')).toBeVisible();
};

/** Types behind a line, for example a new column */
const typeAfter = async (page: Page, line: string, text: string) => {
    await lineOf(page, line).click();
    await page.keyboard.press('End');
    await page.keyboard.type(text);
};

const openFromList = async (page: Page, name: string) => {
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    const list = page.getByRole('dialog', { name: 'Open diagram' });
    await list.getByRole('row').filter({ hasText: name }).dblclick();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
};

const clipboard = (page: Page) =>
    page.evaluate(() => navigator.clipboard.readText());

test('shows the diagram and follows the canvas, also in edit mode', async ({
    page,
}) => {
    await openDiagram(page, shop);
    await openTab(page, 'Code');
    await expect(lineOf(page, 'Table "public"."orders" {')).toBeVisible();
    await expect(lineOf(page, '"customer_id" bigint [ref:')).toBeVisible();
    await inPanel(page, 'Copy to clipboard').click();
    await expect
        .poll(() => clipboard(page))
        .toMatch(/Table "public"\."customers" {\n {2}"id" bigint \[pk/);

    await inPanel(page, 'Edit').click();
    await expect(inPanel(page, 'View')).toBeVisible();
    await selectTables(page, 'orders');
    await page.keyboard.press('Delete');
    await expect(tablesOnCanvas(page)).toHaveCount(2);
    await expect(lineOf(page, 'Table "public"."orders" {')).toHaveCount(0);
    await expect(lineOf(page, 'Table "public"."customers" {')).toBeVisible();
    await expectStored(page, ({ tables }) => expect(tables).toHaveLength(2));
});

test('Enter starts a new line although a word is suggested', async ({
    page,
}) => {
    await openDiagram(page, shop);
    await startEditing(page);
    await typeAfter(page, '"email" text', '\nphone text');
    await expect(page.locator('.suggest-widget.visible')).toBeVisible();
    await page.keyboard.press('Enter');
    await page.keyboard.type('city text');
    await expect(columnOnCanvas(page, 'customers', 'phone')).toBeVisible();
    await expect(columnOnCanvas(page, 'customers', 'city')).toBeVisible();
});

test('an edit is shown on the canvas first and saved when it is accepted', async ({
    page,
}) => {
    await openDiagram(page, shop);
    const before = await readDiagram(page);
    await startEditing(page);
    await typeAfter(page, '"email" text', '\nphone text');
    await expect(inPanel(page, 'Accept Changes')).toBeVisible();
    await expect(columnOnCanvas(page, 'customers', 'phone')).toBeVisible();
    expect(await readDiagram(page)).toEqual(before);

    await inPanel(page, 'Undo Changes').click();
    await expect(columnOnCanvas(page, 'customers', 'phone')).toHaveCount(0);
    await expect(lineOf(page, 'phone')).toHaveCount(0);
    expect(await readDiagram(page)).toEqual(before);

    await inPanel(page, 'Edit').click();
    await typeAfter(page, '"email" text', '\nphone text\ncity text [not null]');
    await expect(columnOnCanvas(page, 'customers', 'city')).toBeVisible();
    await inPanel(page, 'Accept Changes').click();
    await expect(inPanel(page, 'Edit')).toBeVisible();
    await expectStored(page, ({ tables, relationships }) => {
        const customers = tables.find(({ id }) => id === 'customers')!;
        expect(customers.fields).toMatchObject([
            { id: 'customers.id', primaryKey: true },
            { id: 'customers.email' },
            { name: 'phone', nullable: true },
            { name: 'city', nullable: false },
        ]);
        expect(relationships).toEqual(before.relationships);
    });
    // One step to undo
    await clickEmptySpot(page);
    await page.keyboard.press('ControlOrMeta+z');
    await expectStored(page, ({ tables }) =>
        expect(tables).toEqual(before.tables)
    );
});

test('accepting right after the last key takes all of the text', async ({
    page,
}) => {
    await openDiagram(page, shop);
    await startEditing(page);
    await typeAfter(page, '"email" text', '\nphone text');
    await inPanel(page, 'Accept Changes').click();
    await expectStored(page, ({ tables }) =>
        expect(
            tables.find(({ id }) => id === 'customers')!.fields
        ).toMatchObject([
            { name: 'id' },
            { name: 'email' },
            { name: 'phone', type: { name: 'text' } },
        ])
    );
});

test('a syntax error is marked and changes nothing', async ({ page }) => {
    await openDiagram(page, shop);
    const before = await readDiagram(page);
    await startEditing(page);
    await typeAfter(page, '"email" text', '\nphone text [[[');
    const panel = explorer(page);
    await expect(panel.getByText('Syntax Error')).toBeVisible();
    await expect(panel.getByText(/Line 4: /)).toBeVisible();
    await expect(inPanel(page, 'Accept Changes')).toBeDisabled();
    await expect(columnOnCanvas(page, 'customers', 'phone')).toHaveCount(0);

    // Pressed before the text was read, Accept refuses it as well
    await page.keyboard.type(' ');
    await inPanel(page, 'Accept Changes').click();
    await expect(panel.getByText('Syntax Error')).toBeVisible();
    await expect(lineOf(page, 'phone')).toBeVisible();
    expect(await readDiagram(page)).toEqual(before);

    await inPanel(page, 'Undo Changes').click();
    await expect(panel.getByText('Syntax Error')).toHaveCount(0);
    await expect(tablesOnCanvas(page)).toHaveCount(3);
    expect(await readDiagram(page)).toEqual(before);
});

test('a renamed table keeps its place, colour and relationships', async ({
    page,
}) => {
    await openDiagram(page, shop);
    const before = await readDiagram(page);
    await openTab(page, 'Code');
    await expect(lineOf(page, 'Table "public"."orders" {')).toBeVisible();
    await inPanel(page, 'Copy to clipboard').click();
    await expect.poll(() => clipboard(page)).toContain('"orders"');
    await inPanel(page, 'Edit').click();
    await lineOf(page, 'Table "public"."orders" {').click();
    await page.evaluate(async () => {
        const dbml = await navigator.clipboard.readText();
        await navigator.clipboard.writeText(
            dbml.replaceAll('"orders"', '"purchases"')
        );
    });
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('ControlOrMeta+v');
    await inPanel(page, 'Accept Changes').click();
    await expect(tableOnCanvas(page, 'purchases')).toBeVisible();
    const unnamed = ({ id, x, y, color, order, fields }: TestTable) => ({
        id,
        x,
        y,
        color,
        order,
        fields,
    });
    await expectStored(page, ({ tables, relationships }) => {
        expect(tables.map(({ id, name }) => [id, name])).toEqual([
            ['customers', 'customers'],
            ['order_items', 'order_items'],
            ['orders', 'purchases'],
        ]);
        expect(tables.map(unnamed)).toEqual(before.tables.map(unnamed));
        expect(relationships).toEqual(before.relationships);
    });
});

test('opening another diagram during a preview leaves both as they were', async ({
    page,
}) => {
    await storeDiagrams(page, shop, library);
    await page.goto(`/schemadesign/diagrams/${shop.id}`);
    await diagramIsOpen(page, shop);
    const [shopBefore, libraryBefore] = [
        await readDiagram(page, shop.id),
        await readDiagram(page, library.id),
    ];
    await startEditing(page);
    await typeAfter(page, '"email" text', '\nphone text');
    await expect(columnOnCanvas(page, 'customers', 'phone')).toBeVisible();

    await openFromList(page, 'Library');
    await expect(tableOnCanvas(page, 'books')).toBeVisible();
    await expect(tablesOnCanvas(page)).toHaveCount(1);
    await openTab(page, 'Objects');
    const { x, y } = await headerOf(tableOnCanvas(page, 'books'));
    await dragAlong(page, { x, y }, { x: x + 100, y });
    await expectStored(page, ({ tables }) => {
        expect(tables.map(({ id }) => id)).toEqual(['books']);
        expect(tables[0].x).toBeGreaterThan(50);
        expect(tables[0].fields).toEqual(libraryBefore.tables[0].fields);
    });

    await page.reload();
    await expect(tableOnCanvas(page, 'books')).toBeVisible();
    await expect(tablesOnCanvas(page)).toHaveCount(1);
    expect((await readDiagram(page, shop.id)).tables).toEqual(
        shopBefore.tables
    );
});

test('an unfinished edit waits while the user looks at something else', async ({
    page,
}) => {
    await storeDiagrams(page, shop, library);
    await page.goto(`/schemadesign/diagrams/${shop.id}`);
    await diagramIsOpen(page, shop);
    await startEditing(page);
    await typeAfter(page, '"email" text', '\nphone text');
    await expect(columnOnCanvas(page, 'customers', 'phone')).toBeVisible();

    await openTab(page, 'Objects');
    await expect(columnOnCanvas(page, 'customers', 'phone')).toHaveCount(0);
    await openTab(page, 'Code');
    await expect(lineOf(page, 'phone text')).toBeVisible();
    await expect(columnOnCanvas(page, 'customers', 'phone')).toBeVisible();

    await openFromList(page, 'Library');
    await openFromList(page, 'Shop');
    await expect(lineOf(page, 'phone text')).toBeVisible();
    await expect(inPanel(page, 'Accept Changes')).toBeVisible();

    // The text no longer fits when the diagram has changed since
    await openTab(page, 'Objects');
    await selectTables(page, 'order_items');
    await page.keyboard.press('Delete');
    await expect(tablesOnCanvas(page)).toHaveCount(2);
    await openTab(page, 'Code');
    await expect(
        page.getByText('DBML edit discarded', { exact: true }).first()
    ).toBeVisible();
    await expect(lineOf(page, 'phone text')).toHaveCount(0);
    await page.getByRole('button', { name: 'Copy text' }).click();
    await expect.poll(() => clipboard(page)).toContain('phone text');
    await expectStored(page, ({ tables }) =>
        expect(tables.map(({ id }) => id)).toEqual(['customers', 'orders'])
    );
});

test('asks before the page closes on an edit that is not accepted', async ({
    page,
}) => {
    await openDiagram(page, shop);
    await startEditing(page);
    await typeAfter(page, '"email" text', '\nphone text');
    await expect(inPanel(page, 'Accept Changes')).toBeVisible();

    const asking = page.waitForEvent('dialog');
    await page.close({ runBeforeUnload: true });
    const question = await asking;
    expect(question.type()).toBe('beforeunload');
    await question.dismiss();
    await expect(lineOf(page, 'phone text')).toBeVisible();

    // Nothing to lose after that
    await inPanel(page, 'Accept Changes').click();
    await expectStored(page, ({ tables }) =>
        expect(
            tables.find(({ id }) => id === 'customers')!.fields
        ).toHaveLength(3)
    );
    await page.reload();
    await expect(columnOnCanvas(page, 'customers', 'phone')).toBeVisible();
});
