import type { Page } from '@playwright/test';
import {
    canvasTool,
    centerOf,
    chooseMenu,
    clickEmptySpot,
    colorOf,
    column,
    columnOnCanvas,
    diagram,
    dragAlong,
    emptySpot,
    expect,
    expectStored,
    explorer,
    headerOf,
    nextFrame,
    openDiagram,
    readDiagram,
    relationship,
    selectTables,
    shopDiagram,
    statusBar,
    table,
    tableOnCanvas,
    tablesOnCanvas,
    test,
    viewIsAtRest,
    viewOf,
    type TestDiagram,
} from './support';

const selected = (page: Page) => page.locator('.react-flow__node.selected');

const backgroundOf = (element: Element): string =>
    getComputedStyle(element).backgroundColor;

const chooseFromCanvasMenu = async (page: Page, ...path: string[]) => {
    for (const [index, name] of path.entries()) {
        const item = page.getByRole('menuitem', { name, exact: true }).last();
        if (index === path.length - 1) {
            await item.click();
        } else {
            await item.hover();
            await item.press('ArrowRight');
        }
    }
};

test('a dragged table stays where it was dropped', async ({ page }) => {
    await openDiagram(page, shopDiagram());
    const start = await headerOf(tableOnCanvas(page, 'orders'));
    const { zoom } = await viewOf(page);
    await dragAlong(page, start, { x: start.x + 80, y: start.y + 160 });

    await expectStored(page, ({ tables }) => {
        const { x, y } = tables.find(({ id }) => id === 'orders')!;
        expect(Math.abs(x - (420 + 80 / zoom))).toBeLessThan(5);
        expect(Math.abs(y - 160 / zoom)).toBeLessThan(5);
    });
    await page.keyboard.press('ControlOrMeta+z');
    await expectStored(page, ({ tables }) =>
        expect(tables.find(({ id }) => id === 'orders')).toMatchObject({
            x: 420,
            y: 0,
        })
    );
});

test('pan and zoom by mouse, toolbar and keyboard', async ({ page }) => {
    await openDiagram(page, shopDiagram());
    const start = await viewOf(page);
    const spot = await emptySpot(page);

    // The mouse wheel or two fingers
    await page.mouse.move(spot.x, spot.y);
    await page.mouse.wheel(60, 90);
    await expect
        .poll(async () => (await viewOf(page)).y)
        .toBeLessThan(start.y - 30);
    await viewIsAtRest(page);
    const scrolled = await viewOf(page);
    expect(scrolled.x).toBeLessThan(start.x - 20);
    expect(scrolled.zoom).toBe(start.zoom);

    // Holding the background
    await dragAlong(page, spot, { x: spot.x - 100, y: spot.y - 40 });
    const dragged = await viewOf(page);
    expect(Math.abs(dragged.x - (scrolled.x - 100))).toBeLessThan(5);
    expect(Math.abs(dragged.y - (scrolled.y - 40))).toBeLessThan(5);

    // Pinching
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -20);
    await page.keyboard.up('Control');
    await expect
        .poll(async () => (await viewOf(page)).zoom)
        .toBeGreaterThan(start.zoom);

    const toolbar = statusBar(page);
    await toolbar.getByRole('button', { name: /^Zoom \d+%/ }).click();
    await expect(toolbar.getByText('100%', { exact: true })).toBeVisible();
    await toolbar.getByRole('button', { name: 'Zoom out' }).click();
    await viewIsAtRest(page);
    expect((await viewOf(page)).zoom).toBeLessThan(1);
    await page.keyboard.press('+');
    await expect
        .poll(async () => (await viewOf(page)).zoom)
        .toBeGreaterThan(0.99);
    await toolbar.getByRole('button', { name: 'Show all' }).click();
    await viewIsAtRest(page);
    expect((await viewOf(page)).zoom).toBeCloseTo(start.zoom, 2);
});

test('selects tables with a frame and moves them together', async ({
    page,
}) => {
    await openDiagram(page, shopDiagram());
    const first = (await tableOnCanvas(page, 'customers').boundingBox())!;
    const second = (await tableOnCanvas(page, 'orders').boundingBox())!;
    await page.keyboard.down('Shift');
    await nextFrame(page);
    await dragAlong(
        page,
        { x: first.x - 20, y: first.y - 40 },
        {
            x: second.x + second.width + 20,
            y: second.y + second.height + 40,
        }
    );
    await page.keyboard.up('Shift');
    await expect(selected(page)).toHaveCount(2);

    const handle = await headerOf(tableOnCanvas(page, 'customers'));
    await dragAlong(page, handle, { x: handle.x, y: handle.y + 120 });
    await expectStored(page, ({ tables }) => {
        const y = Object.fromEntries(tables.map((t) => [t.id, t.y]));
        expect(y.customers).toBeGreaterThan(100);
        expect(y.orders).toBe(y.customers);
        expect(y.order_items).toBe(0);
    });
    await clickEmptySpot(page);
    await expect(selected(page)).toHaveCount(0);
});

test('the colour of a table', async ({ page }) => {
    await openDiagram(page, shopDiagram());
    const orders = tableOnCanvas(page, 'orders');
    const { x, y } = await headerOf(orders);
    await page.mouse.click(x, y, { button: 'right' });
    const before = await colorOf(orders).evaluate(backgroundOf);
    await page.getByRole('menuitem', { name: 'Color', exact: true }).hover();
    await page.getByRole('menu').getByLabel('Color 3', { exact: true }).click();
    await expect(colorOf(orders)).not.toHaveCSS('background-color', before);
    // Not a fixed value: it changes with the palette of the app
    await expectStored(page, ({ tables }) =>
        expect(tables.find(({ id }) => id === 'orders')!.color).toBe(
            'var(--color-tag-3)'
        )
    );
});

test('an area takes the tables inside it along', async ({ page }) => {
    await openDiagram(
        page,
        shopDiagram({
            areas: [
                {
                    id: 'billing',
                    name: 'Billing',
                    x: 380,
                    y: 260,
                    width: 400,
                    height: 300,
                    color: 'var(--color-tag-2)',
                },
            ],
        })
    );
    const area = page.locator('.react-flow__node-area');
    const orders = tableOnCanvas(page, 'orders');
    const from = await headerOf(orders);
    const box = (await area.boundingBox())!;
    await dragAlong(page, from, { x: box.x + 60, y: box.y + 100 });
    await expectStored(page, ({ tables }) =>
        expect(
            tables.filter((t) => t.parentAreaId === 'billing').map((t) => t.id)
        ).toEqual(['orders'])
    );

    const before = await readDiagram(page);
    await dragAlong(
        page,
        { x: box.x + 100, y: box.y + box.height - 12 },
        { x: box.x + 100, y: box.y + box.height + 48 }
    );
    await expectStored(page, ({ areas, tables }) => {
        const moved = areas[0].y - before.areas[0].y;
        expect(moved).toBeGreaterThan(50);
        const y = (rows: typeof tables) =>
            rows.find(({ id }) => id === 'orders')!.y;
        expect(y(tables) - y(before.tables)).toBeCloseTo(moved, 0);
    });
});

test('areas and sticky notes from the menu of the canvas', async ({ page }) => {
    await openDiagram(page, shopDiagram());
    await clickEmptySpot(page, { button: 'right' });
    await chooseFromCanvasMenu(page, 'New area');
    await expect(page.locator('.react-flow__node-area')).toHaveCount(1);
    await page.keyboard.press('Escape');

    await clickEmptySpot(page, { button: 'right' });
    await chooseFromCanvasMenu(page, 'New note');
    const note = page.locator('.react-flow__node-note');
    await expect(note).toHaveCount(1);
    const text = note.getByRole('textbox');
    if (!(await text.isVisible())) await note.dblclick();
    await text.fill('Ask **sales** about <b>refunds</b>');
    await clickEmptySpot(page);
    await expect(note.locator('strong')).toHaveText('sales');
    // Raw HTML stays text
    await expect(note).toContainText('<b>refunds</b>');
    await expectStored(page, ({ areas, notes }) => {
        expect(areas).toHaveLength(1);
        expect(notes.map(({ content }) => content)).toEqual([
            'Ask **sales** about <b>refunds</b>',
        ]);
    });
});

test('a long table shows all columns on request', async ({ page }) => {
    const columns = Array.from({ length: 15 }, (_, index) =>
        column('wide', `column_${index + 1}`, 'text')
    );
    await openDiagram(page, diagram({ tables: [table('wide', columns)] }));
    await expect(columnOnCanvas(page, 'wide', 'column_10')).toBeVisible();
    await expect(columnOnCanvas(page, 'wide', 'column_11')).toHaveCount(0);
    const more = tableOnCanvas(page, 'wide').locator('[aria-expanded]');
    await more.click();
    await expect(columnOnCanvas(page, 'wide', 'column_15')).toBeVisible();
    await more.click();
    await expect(columnOnCanvas(page, 'wide', 'column_15')).toHaveCount(0);

    await chooseMenu(page, 'View', 'Expand all tables');
    await expect(columnOnCanvas(page, 'wide', 'column_15')).toBeVisible();
});

test('the search finds tables, shows where they are and hides them', async ({
    page,
}) => {
    await openDiagram(page, shopDiagram());
    const panel = explorer(page);
    const search = panel.getByRole('textbox', { name: 'Search objects' });
    await page.keyboard.press('ControlOrMeta+f');
    await expect(search).toBeFocused();
    const rowOf = (name: string) =>
        panel.getByRole('treeitem', { name, exact: true });

    const canvas = await centerOf(page.locator('.react-flow'));
    const expectInTheMiddle = (name: string) =>
        expect
            .poll(async () => {
                const node = await centerOf(tableOnCanvas(page, name));
                return Math.hypot(node.x - canvas.x, node.y - canvas.y);
            })
            .toBeLessThan(20);

    await search.fill('items');
    await expect(rowOf('orders')).toHaveCount(0);
    await rowOf('order_items').dblclick();
    await expectInTheMiddle('order_items');

    await search.fill('');
    await rowOf('orders').hover();
    await panel.getByRole('button', { name: 'Hide orders' }).click();
    await expect(tableOnCanvas(page, 'orders')).toHaveCount(0);
    await expect(tablesOnCanvas(page)).toHaveCount(2);
    // Hidden is not deleted
    expect((await readDiagram(page)).tables).toHaveLength(3);
    await page.reload();
    await expect(tablesOnCanvas(page)).toHaveCount(2);
    // The list says so, so that nobody misses the hidden tables
    await expect(panel).toContainText('1 hidden');
    await panel
        .getByRole('button', { name: 'Show orders', exact: true })
        .click();
    await expect(tablesOnCanvas(page)).toHaveCount(3);
    await expect(panel).not.toContainText('1 hidden');
    // The view goes to the table and does not return to the overview, which
    // the app shows half a second after the filter has changed
    await rowOf('orders').dblclick();
    await expectInTheMiddle('orders');
    await page.waitForTimeout(1200);
    await expectInTheMiddle('orders');
});

test('a selected table highlights its relationships', async ({ page }) => {
    await openDiagram(
        page,
        shopDiagram({
            relationships: [
                relationship('customers.id', 'orders.customer_id'),
                relationship('orders.id', 'order_items.order_id'),
            ],
        })
    );
    const strokeOf = (id: string) =>
        page
            .locator(
                `.react-flow__edge[data-id="${id}"] .react-flow__edge-path`
            )
            .evaluate((path) => getComputedStyle(path).stroke);
    const mine = 'customers.id-orders.customer_id';
    const other = 'orders.id-order_items.order_id';
    const reference = columnOnCanvas(page, 'orders', 'customer_id');
    const line = await strokeOf(mine);
    expect(await strokeOf(other)).toBe(line);
    const row = await reference.evaluate(backgroundOf);

    await selectTables(page, 'customers');
    await expect.poll(() => strokeOf(mine)).not.toBe(line);
    expect(await strokeOf(other)).toBe(line);
    await expect(reference).not.toHaveCSS('background-color', row);
});

test('the mini map moves the view', async ({ page }) => {
    await openDiagram(page, shopDiagram());
    const map = page.getByTestId('rf__minimap');
    await expect(map.locator('.react-flow__minimap-node')).toHaveCount(3);

    const toolbar = statusBar(page);
    for (let i = 0; i < 4; i++) {
        await toolbar.getByRole('button', { name: 'Zoom in' }).click();
        await viewIsAtRest(page);
    }
    const before = await viewOf(page);
    const middle = await centerOf(map);
    await dragAlong(page, middle, { x: middle.x + 25, y: middle.y + 10 });
    const after = await viewOf(page);
    expect(after.zoom).toBe(before.zoom);
    expect(Math.abs(after.x - before.x)).toBeGreaterThan(50);

    await toolbar.getByRole('button', { name: 'Hide mini map' }).click();
    await expect(map).toHaveCount(0);
});

test('auto arrange leaves no table on top of another', async ({ page }) => {
    const names = Array.from({ length: 30 }, (_, index) => `table_${index}`);
    await openDiagram(
        page,
        diagram({
            // All in one heap
            tables: names.map((name, index) =>
                table(
                    name,
                    [
                        column(name, 'id', 'bigint', { primaryKey: true }),
                        column(name, 'parent_id'),
                        ...Array.from({ length: index % 9 }, (_, i) =>
                            column(name, `value_${i}`, 'text')
                        ),
                    ],
                    { x: index * 7, y: index * 5, order: index }
                )
            ),
            relationships: names
                .slice(1)
                .map((name, index) =>
                    relationship(`table_${index % 7}.id`, `${name}.parent_id`)
                ),
        })
    );
    await canvasTool(page, 'Auto arrange diagram').click();
    await page
        .getByRole('button', { name: 'Auto arrange', exact: true })
        .click();
    const last = ({ tables }: TestDiagram) =>
        tables.find(({ id }) => id === 'table_29')!;
    await expectStored(page, (diagram) =>
        expect(last(diagram).x).not.toBe(29 * 7)
    );
    // Then the view moves until it shows all of them
    await expect(tablesOnCanvas(page)).toHaveCount(30);
    await viewIsAtRest(page);

    const boxes = await tablesOnCanvas(page).evaluateAll((nodes) =>
        nodes.map((node) => {
            const { left, right, top, bottom } = node.getBoundingClientRect();
            return { left, right, top, bottom };
        })
    );
    expect(boxes).toHaveLength(30);
    const overlaps = boxes.flatMap((a, i) =>
        boxes
            .slice(i + 1)
            .filter(
                (b) =>
                    a.left < b.right &&
                    b.left < a.right &&
                    a.top < b.bottom &&
                    b.top < a.bottom
            )
    );
    expect(overlaps).toHaveLength(0);
    // One step to undo
    await page.keyboard.press('ControlOrMeta+z');
    await expectStored(page, (diagram) =>
        expect(last(diagram)).toMatchObject({ x: 29 * 7, y: 29 * 5 })
    );
});

test('full screen', async ({ page }) => {
    await openDiagram(page, shopDiagram());
    const isFullScreen = () =>
        page.evaluate(() => document.fullscreenElement !== null);
    await statusBar(page)
        .getByRole('button', { name: 'Full screen', exact: true })
        .click();
    await expect.poll(isFullScreen).toBe(true);
    await statusBar(page)
        .getByRole('button', { name: 'Exit full screen' })
        .click();
    await expect.poll(isFullScreen).toBe(false);
});

test('light and dark', async ({ page }) => {
    await openDiagram(page, shopDiagram());
    const root = page.locator('html');
    const background = () => explorer(page).evaluate(backgroundOf);
    await expect(root).not.toHaveClass(/dark/);
    const light = await background();

    await chooseMenu(page, 'View', /^Theme/, 'Dark');
    await expect(root).toHaveClass(/dark/);
    expect(await background()).not.toBe(light);
    await page.reload();
    await expect(root).toHaveClass(/dark/);

    await page.keyboard.press('ControlOrMeta+m');
    await expect(root).not.toHaveClass(/dark/);
    await expect.poll(background).toBe(light);
});

test('keyboard shortcuts, also while typing', async ({ page }) => {
    await openDiagram(page, shopDiagram());
    await page.keyboard.press('?');
    const help = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
    await expect(help).toContainText('Duplicate the selection');
    await expect(help.getByRole('button', { name: 'Close' })).toBeFocused();
    await nextFrame(page);
    await page.keyboard.press('Escape');
    await expect(help).toHaveCount(0);

    await page.keyboard.press('ControlOrMeta+a');
    await expect(selected(page)).toHaveCount(3);
    await page.keyboard.press('ControlOrMeta+b');
    const panel = explorer(page);
    await expect(panel).toBeHidden();
    await page.keyboard.press('ControlOrMeta+b');
    await expect(panel).toBeVisible();

    // In a text field the same keys edit the text
    const filter = panel.getByRole('textbox', {
        name: 'Search objects',
    });
    await filter.fill('orders');
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('Delete');
    await expect(filter).toHaveValue('');
    await expect(tablesOnCanvas(page)).toHaveCount(3);
});
