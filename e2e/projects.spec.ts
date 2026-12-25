import { readFile } from 'node:fs/promises';
import type { Locator, Page } from '@playwright/test';
import {
    canvasTool,
    chooseMenu,
    column,
    diagram,
    diagramIsOpen,
    dragAlong,
    expect,
    expectStored,
    explorer,
    centerOf,
    fullDiagram,
    holdWrites,
    headerOf,
    openDiagram,
    readDiagram,
    relationship,
    shopDiagram,
    storeDiagrams,
    table,
    tableOnCanvas,
    tablesOnCanvas,
    test,
    type TestDiagram,
} from './support';

const library = diagram({
    id: 'library-diagram',
    name: 'Library',
    databaseType: 'mysql',
    tables: [
        table('books', [column('books', 'id', 'int', { primaryKey: true })]),
        table('loans', [column('loans', 'book_id', 'int')], { x: 420 }),
    ],
    relationships: [relationship('books.id', 'loans.book_id')],
});
const shop = shopDiagram({ id: 'shop-diagram', name: 'Shop' });

const title = (page: Page) => page.getByRole('heading', { level: 1 });

const openList = async (page: Page): Promise<Locator> => {
    await page.keyboard.press('ControlOrMeta+o');
    const list = page.getByRole('dialog', { name: 'Open diagram' });
    await expect(list.getByRole('searchbox')).toBeVisible();
    return list;
};

const rowOf = (list: Locator, name: string): Locator =>
    list.getByRole('row').filter({ hasText: name });

const chooseForRow = async (page: Page, name: string, action: string) => {
    await page
        .getByRole('button', { name: `Actions for ${name}`, exact: true })
        .click();
    await page.getByRole('menuitem', { name: action }).click();
};

/** The tables in the explorer, from top to bottom */
const expectTableOrder = (page: Page, ...names: string[]): Promise<void> =>
    expect
        .poll(async () => {
            const rows = explorer(page).locator(
                '[role="treeitem"][aria-level="2"]'
            );
            const labels = await rows.evaluateAll((elements) =>
                elements.map((element) => element.getAttribute('aria-label'))
            );
            // Tables are the first group of the list
            return labels.slice(0, names.length);
        })
        .toEqual(names);

/** Every table, area and note with its place, size and text */
const contentOfCanvas = (page: Page) =>
    page
        .locator('.react-flow__node')
        .evaluateAll((nodes) =>
            (nodes as HTMLElement[])
                .map(
                    ({
                        dataset,
                        style,
                        offsetWidth,
                        offsetHeight,
                        innerText,
                    }) => [
                        dataset.id,
                        style.transform,
                        offsetWidth,
                        offsetHeight,
                        innerText,
                    ]
                )
                .sort()
        );

const isSaved = (page: Page): Promise<void> =>
    expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();

test('renames the diagram in the title bar', async ({ page }) => {
    await openDiagram(page, shop);
    const field = page.getByRole('textbox', { name: 'Rename diagram' });

    await title(page).dblclick();
    await expect(field).toBeFocused();
    await field.fill('Never mind');
    await field.press('Escape');
    await expect(title(page)).toHaveText('Shop');

    await chooseMenu(page, 'Rename diagram');
    await expect(field).toBeFocused();
    await field.fill('Web shop');
    await field.press('Enter');
    await expect(title(page)).toHaveText('Web shop');
    await expectStored(page, ({ name }) => expect(name).toBe('Web shop'));
    await page.reload();
    await expect(title(page)).toHaveText('Web shop');
});

test('opens another diagram from the list', async ({ page }) => {
    await storeDiagrams(page, shop, library);
    await page.goto('/schemadesign');
    await diagramIsOpen(page, shop);
    await expect(title(page)).toHaveText('Shop');

    let list = await openList(page);
    await expect(rowOf(list, 'Shop')).toContainText('Open now');
    await expect(rowOf(list, 'Library')).toContainText('MySQL');
    await list.getByRole('searchbox').fill('libr');
    await expect(rowOf(list, 'Shop')).toHaveCount(0);
    await page.keyboard.press('Enter');
    await expect(list).toBeHidden();
    await expect(page).toHaveURL(/\/diagrams\/library-diagram$/);
    await expect(title(page)).toHaveText('Library');
    await expect(tableOnCanvas(page, 'books')).toBeVisible();
    await expect(tablesOnCanvas(page)).toHaveCount(2);

    list = await openList(page);
    await rowOf(list, 'Shop').dblclick();
    await expect(tablesOnCanvas(page)).toHaveCount(3);
    await page.goBack();
    await expect(title(page)).toHaveText('Library');
    await expect(tablesOnCanvas(page)).toHaveCount(2);
});

test('renames, duplicates and deletes diagrams in the list', async ({
    page,
}) => {
    await storeDiagrams(page, shop, library);
    await page.goto('/schemadesign/diagrams/shop-diagram');
    await diagramIsOpen(page, shop);
    const list = await openList(page);

    await chooseForRow(page, 'Library', 'Rename');
    const field = list.getByRole('textbox', { name: 'Diagram name' });
    await expect(field).toBeFocused();
    await field.fill('City library');
    await field.press('Enter');
    await expect(rowOf(list, 'City library')).toHaveCount(1);

    await chooseForRow(page, 'City library', 'Duplicate');
    const copy = rowOf(list, 'City library (Copy)');
    await expect(copy.getByRole('cell').nth(2)).toHaveText('2');

    await chooseForRow(page, 'City library', 'Delete');
    const question = page.getByRole('alertdialog', {
        name: 'Delete "City library"?',
    });
    await question.getByRole('button', { name: 'Cancel' }).click();
    await expect(rowOf(list, 'City library')).toHaveCount(2);
    await chooseForRow(page, 'City library', 'Delete');
    await question.getByRole('button', { name: 'Delete' }).click();
    await expect(rowOf(list, 'City library')).toHaveCount(1);
    expect(await readDiagram(page, 'library-diagram')).toMatchObject({
        tables: [],
        relationships: [],
    });

    // The copy does not need the original
    await copy.dblclick();
    await expect(title(page)).toHaveText('City library (Copy)');
    await diagramIsOpen(page, library);
    expect((await readDiagram(page)).relationships).toHaveLength(1);
});

test('duplicates and deletes the open diagram', async ({ page }) => {
    await openDiagram(page, shop);
    await chooseMenu(page, 'Duplicate diagram');
    await expect(title(page)).toHaveText('Shop (Copy)');
    await expect(page).not.toHaveURL(/shop-diagram/);
    await diagramIsOpen(page, shop);

    const confirmDelete = async () => {
        await chooseMenu(page, 'Delete diagram');
        await page
            .getByRole('alertdialog')
            .getByRole('button', { name: 'Delete' })
            .click();
    };
    await confirmDelete();
    await expect(title(page)).toHaveText('Shop');
    await expect(tablesOnCanvas(page)).toHaveCount(3);
    // Without the last one the app starts like for a new user
    await confirmDelete();
    await expect(
        page.getByRole('dialog').getByRole('radio', { name: 'MySQL' })
    ).toBeVisible();
});

test('saves on its own', async ({ page }) => {
    await openDiagram(page, shop);
    const { x, y } = await headerOf(tableOnCanvas(page, 'orders'));
    await dragAlong(page, { x, y }, { x, y: y + 150 });
    await canvasTool(page, 'New table').click();
    await expect(tablesOnCanvas(page)).toHaveCount(4);
    await isSaved(page);
    const { tables } = await readDiagram(page);
    expect(tables).toHaveLength(4);
    expect(tables.find(({ id }) => id === 'orders')!.y).toBeGreaterThan(100);
});

test('asks before the page closes on a change that is not saved yet', async ({
    page,
}) => {
    await openDiagram(page, shop);
    const release = await holdWrites(page);
    await canvasTool(page, 'New table').click();
    await expect(page.getByRole('status').first()).toHaveText(/Saving/);

    const asking = page.waitForEvent('dialog');
    await page.close({ runBeforeUnload: true });
    const question = await asking;
    expect(question.type()).toBe('beforeunload');
    await question.dismiss();

    await release();
    await isSaved(page);
    await page.reload();
    await expect(tablesOnCanvas(page)).toHaveCount(4);
});

test('everything is still there after a refresh', async ({ page }) => {
    const full = fullDiagram();
    await openDiagram(page, full);
    await expectTableOrder(page, 'customers', 'orders', 'order_items');
    // The user puts the last table first
    const rowOf = (name: string) =>
        explorer(page).getByRole('treeitem', { name, exact: true });
    const last = rowOf('order_items');
    await last.hover();
    const handle = last.getByRole('button', { name: 'Drag to reorder' });
    const top = await centerOf(rowOf('customers'));
    await dragAlong(page, await centerOf(handle), { x: top.x, y: top.y - 10 });
    const names = ['order_items', 'customers', 'orders'];
    await expectTableOrder(page, ...names);
    await expectStored(page, ({ tables }) =>
        expect(tables.find((t) => t.id === 'order_items')!.order).toBe(0)
    );
    await isSaved(page);
    const before = await readDiagram(page);
    const content = await contentOfCanvas(page);
    expect(content).toHaveLength(6);

    await page.reload();
    await diagramIsOpen(page, full);
    await expectTableOrder(page, ...names);
    await expect(page.locator('.react-flow__node-area')).toContainText(
        'People'
    );
    await expect(
        page.locator('.react-flow__node-note').locator('strong')
    ).toHaveText('sales');
    expect(await readDiagram(page)).toEqual(before);
    expect(await contentOfCanvas(page)).toEqual(content);
});

// --- Backup files ----------------------------------------------------------

const chooseBackup = async (
    page: Page,
    file: { name: string; content: string }
): Promise<Locator> => {
    await chooseMenu(page, 'Import', 'JSON');
    const dialog = page.getByRole('dialog', { name: 'Import diagram' });
    await dialog.locator('input[type=file]').setInputFiles({
        name: file.name,
        mimeType: 'application/json',
        buffer: Buffer.from(file.content),
    });
    return dialog;
};

/** An import gives everything new ids, so names take their place here */
const withNames = (diagram: TestDiagram): unknown => {
    const names = new Map<string, string>();
    for (const { id, name, ...table } of diagram.tables) {
        names.set(id, name);
        for (const field of table.fields) {
            names.set(field.id, `${name}.${field.name}`);
        }
        for (const index of table.indexes) names.set(index.id, index.name);
        for (const check of table.checkConstraints ?? []) {
            names.set(check.id, check.expression);
        }
    }
    diagram.areas.forEach(({ id, name }) => names.set(id, name));
    const { name, databaseType, ...rest } = diagram;
    const { tables, relationships, areas, notes, customTypes } = rest;
    const text = JSON.stringify(
        { tables, relationships, areas, notes, customTypes },
        (key, value) =>
            ['createdAt', 'diagramId'].includes(key)
                ? undefined
                : (names.get(value) ?? value)
    );
    const content: Record<string, { id?: string; name?: string }[]> =
        JSON.parse(text);
    for (const rows of Object.values(content)) {
        rows.sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''));
        rows.forEach((row) => delete row.id);
    }
    return { name, databaseType, ...content };
};

test('a JSON backup brings the whole diagram back', async ({ page }) => {
    await openDiagram(page, fullDiagram());
    const original = await readDiagram(page);
    const downloading = page.waitForEvent('download');
    await chooseMenu(page, 'Export', 'JSON');
    const download = await downloading;
    expect(download.suggestedFilename()).toBe('Shop.json');
    const content = await readFile(await download.path(), 'utf8');

    const importing = await chooseBackup(page, { name: 'Shop.json', content });
    await importing.getByRole('button', { name: 'Import' }).click();
    await expect(page).not.toHaveURL(/test-diagram/);
    await diagramIsOpen(page, fullDiagram());
    expect(withNames(await readDiagram(page))).toEqual(withNames(original));
    // The diagram the backup was made from is untouched
    expect(await readDiagram(page, original.id)).toEqual(original);
});

test('a broken file is refused with a reason', async ({ page }) => {
    await openDiagram(page, shop);
    for (const [content, reason] of [
        ['{\n  "name": "Shop",\n  "tables": [,]\n}', /Invalid JSON.*\[,\]/s],
        ['', /Invalid JSON/],
        ['[1, 2]', /not a valid diagram: expected an object/],
        ['{ "name": "Shop" }', /not a valid diagram: .*id.*missing/],
        [
            JSON.stringify({
                ...shop,
                tables: [{ ...shop.tables[0], fields: 'none' }],
            }),
            /tables\[0\]\.fields: expected array, found "none"/,
        ],
    ] as const) {
        const dialog = await chooseBackup(page, {
            name: 'backup.json',
            content,
        });
        await dialog.getByRole('button', { name: 'Import' }).click();
        const alert = dialog.getByRole('alert');
        await expect(alert).toContainText('Error importing diagram');
        await expect(alert).toContainText(reason);
        await dialog.getByRole('button', { name: 'Cancel' }).click();
        await expect(dialog).toBeHidden();
    }

    const dialog = await chooseBackup(page, { name: 'notes.txt', content: '' });
    await expect(dialog).toContainText('File type not supported');
    await expect(dialog.getByRole('button', { name: 'Import' })).toBeDisabled();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(title(page)).toHaveText('Shop');
    await expect(tablesOnCanvas(page)).toHaveCount(3);
});

test('an old file with gaps is repaired and says so', async ({ page }) => {
    await openDiagram(page, library);
    // Written before there were areas, notes and custom types
    const { areas, notes, customTypes, ...old } = shopDiagram({
        name: 'From last year',
    });
    expect([...areas, ...notes, ...customTypes]).toEqual([]);
    const dialog = await chooseBackup(page, {
        name: 'old.json',
        content: JSON.stringify({
            ...old,
            relationships: [
                ...old.relationships,
                relationship('suppliers.id', 'orders.customer_id'),
            ],
        }),
    });
    await dialog.getByRole('button', { name: 'Import' }).click();
    await expect(title(page)).toHaveText('From last year');
    await expect(
        page
            .getByText(
                '1 relationship(s) pointed to missing tables or fields and were removed'
            )
            .first()
    ).toBeVisible();
    await diagramIsOpen(page, old);
    expect((await readDiagram(page)).relationships).toHaveLength(2);
});
