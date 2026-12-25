import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
    canvasTool,
    createDiagram,
    diagram,
    expect,
    folderOf,
    openDiagram,
    ROUTE,
    tableOnCanvas,
    tablesOnCanvas,
    test,
} from './support';

const empty = diagram({ id: 'files-diagram', name: 'Files', tables: [] });
const file = 'files-diagram.schema.json';

test('a new diagram becomes a file in the project', async ({ page }) => {
    await createDiagram(page);
    await expect(page).toHaveURL(new RegExp(`${ROUTE}/diagrams/`));
    await canvasTool(page, 'New table').click();
    await expect(tablesOnCanvas(page)).toHaveCount(1);
    await expect
        .poll(async () => {
            const [name] = await readdir(folderOf(page));
            const text = await readFile(path.join(folderOf(page), name));
            return JSON.parse(text.toString()).tables.length;
        })
        .toBe(1);
});

test('shows changes that Git or an editor made to the file', async ({
    page,
}) => {
    await openDiagram(page, empty);
    await canvasTool(page, 'New table').click();
    await expect(tablesOnCanvas(page)).toHaveCount(1);
    const fullPath = path.join(folderOf(page), file);
    const read = async () => JSON.parse(await readFile(fullPath, 'utf8'));
    await expect.poll(async () => (await read()).tables.length).toBe(1);

    const content = await read();
    content.tables[0].name = 'pulled';
    await writeFile(fullPath, JSON.stringify(content));
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(tableOnCanvas(page, 'pulled')).toBeVisible();

    // Also without coming back to the page first: the edit is added to it
    content.tables[0].name = 'pulled_again';
    await writeFile(fullPath, JSON.stringify(content));
    await canvasTool(page, 'New table').click();
    await expect(tableOnCanvas(page, 'pulled_again')).toBeVisible();
    await expect(tablesOnCanvas(page)).toHaveCount(2);
    await expect.poll(async () => (await read()).tables.length).toBe(2);
});

test('offers to put a file back that is gone', async ({ page }) => {
    await openDiagram(page, empty);
    await rm(path.join(folderOf(page), file));
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.getByRole('button', { name: 'Put it back' }).click();
    await expect
        .poll(() => readdir(folderOf(page)))
        .toEqual(['files.schema.json']);
});

test.describe('with a file that cannot be read', () => {
    test.use({ expectedErrors: [/./] });

    test('says which one and leaves it alone', async ({ page }) => {
        await openDiagram(page, empty);
        const broken = path.join(folderOf(page), 'broken.schema.json');
        await writeFile(broken, '<<<<<<< HEAD');
        await page.goto(ROUTE);
        await expect(
            page.getByText('broken.schema.json', { exact: false }).first()
        ).toBeVisible();
        expect(await readFile(broken, 'utf8')).toBe('<<<<<<< HEAD');
    });
});

test('keeps its settings apart from those of the app', async ({ page }) => {
    await openDiagram(page, empty);
    const keys = await page.evaluate(() => Object.keys(localStorage));
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.filter((key) => !key.startsWith('schemacanvas:'))).toEqual([]);
});
