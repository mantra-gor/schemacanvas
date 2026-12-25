import type { Page } from '@playwright/test';
import {
    centerOf,
    colorOf,
    dragAlong,
    expect,
    explorer,
    inspector,
    openDiagram,
    shopDiagram,
    tableOnCanvas,
    test,
} from './support';

const widthOf = async (page: Page): Promise<number> =>
    (await explorer(page).boundingBox())!.width;

test('the panels beside the canvas keep their size and stay closed', async ({
    page,
}) => {
    await openDiagram(page, shopDiagram());
    await expect(inspector(page)).toBeVisible();
    const width = await widthOf(page);
    const edge = page.getByRole('separator', { name: 'Resize the explorer' });
    const { x, y } = await centerOf(edge);
    await dragAlong(page, { x, y }, { x: x + 100, y });
    expect(Math.abs((await widthOf(page)) - (width + 100))).toBeLessThan(3);

    const topBar = page.getByRole('banner');
    await topBar.getByRole('button', { name: 'Hide properties' }).click();
    await expect(inspector(page)).toHaveCount(0);
    const changed = await widthOf(page);
    await page.reload();
    await expect(tableOnCanvas(page, 'orders')).toBeVisible();
    expect(await widthOf(page)).toBe(changed);
    await expect(inspector(page)).toHaveCount(0);
    await topBar.getByRole('button', { name: 'Show properties' }).click();
    await expect(inspector(page)).toBeVisible();

    // Without a mouse
    await edge.focus();
    await page.keyboard.press('ArrowLeft');
    expect(await widthOf(page)).toBe(changed - 16);
    await edge.dblclick();
    expect(await widthOf(page)).toBe(width);
});

test('one new value in the palette changes the whole app', async ({ page }) => {
    await openDiagram(page, shopDiagram());
    const backgroundOf = (element: Element) =>
        getComputedStyle(element).backgroundColor;
    const primary = page.getByRole('button', { name: 'Export', exact: true });
    const orders = colorOf(tableOnCanvas(page, 'orders'));
    // The first of the colours for tables is the accent colour as well
    const accent = await primary.evaluate(backgroundOf);
    await expect(orders).toHaveCSS('background-color', accent);

    await page.evaluate(() =>
        document.documentElement.style.setProperty(
            '--color-electric-aqua-500',
            'rgb(120, 40, 200)'
        )
    );
    await expect(primary).toHaveCSS('background-color', 'rgb(120, 40, 200)');
    await expect(orders).toHaveCSS('background-color', 'rgb(120, 40, 200)');
});

test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

    test('the panels slide over the canvas, one at a time', async ({
        page,
    }) => {
        await openDiagram(page, shopDiagram());
        const list = page.getByRole('dialog', { name: 'Explorer' });
        const properties = page.getByRole('dialog', { name: 'Properties' });
        await expect(list).toHaveCount(0);

        await page.getByRole('button', { name: 'Objects' }).tap();
        await expect(list).toContainText('customers');
        await list.getByText('orders', { exact: true }).tap();
        await expect(
            properties.getByRole('textbox', { name: 'Table', exact: true })
        ).toHaveValue('orders');
        await expect(list).toHaveCount(0);

        await page.keyboard.press('Escape');
        await expect(properties).toHaveCount(0);
        await expect(tableOnCanvas(page, 'orders')).toBeVisible();
    });
});
