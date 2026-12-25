import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { chooseMenu, expect, fullDiagram, openDiagram, test } from './support';

/** Does something that starts a download and reads the file */
const downloadedFile = async (page: Page, start: () => Promise<void>) => {
    const downloading = page.waitForEvent('download');
    await start();
    const download = await downloading;
    return {
        name: download.suggestedFilename(),
        content: await readFile(await download.path()),
    };
};

/** Shows a picture in the page, as an image viewer would */
const lookAtPicture = (page: Page, content: Buffer, type: string) =>
    page.evaluate(
        async ([base64, type]) => {
            const image = new Image();
            image.src = `data:${type};base64,${base64}`;
            await image.decode();
            const canvas = document.createElement('canvas');
            canvas.width = image.naturalWidth;
            canvas.height = image.naturalHeight;
            const context = canvas.getContext('2d')!;
            context.drawImage(image, 0, 0);
            const { data } = context.getImageData(
                0,
                0,
                canvas.width,
                canvas.height
            );
            const colors = new Set(new Uint32Array(data.buffer));
            const theme = getComputedStyle(document.documentElement);
            const has = (color: string) => {
                context.fillStyle = theme.getPropertyValue(color);
                context.fillRect(0, 0, 1, 1);
                const [red, green, blue] = context.getImageData(
                    0,
                    0,
                    1,
                    1
                ).data;
                return [...colors].some(
                    (color) =>
                        Math.abs((color & 255) - red) < 6 &&
                        Math.abs(((color >> 8) & 255) - green) < 6 &&
                        Math.abs(((color >> 16) & 255) - blue) < 6
                );
            };
            return {
                width: canvas.width,
                height: canvas.height,
                // The colours of the tables customers and order_items
                showsTables: has('--color-tag-3') && has('--color-tag-6'),
            };
        },
        [content.toString('base64'), type]
    );

const scripts = [
    [
        'PostgreSQL',
        'postgresql',
        /CREATE TYPE "public"\."order_status" AS ENUM/,
    ],
    ['MySQL', 'mysql', /`status` ENUM\('new', 'paid', 'sent'\) NOT NULL/],
    ['SQL Server', 'sql_server', /\[id\] BIGINT IDENTITY/],
    ['MariaDB', 'mariadb', /`status` ENUM\('new', 'paid', 'sent'\) NOT NULL/],
    ['SQLite', 'sqlite', /INTEGER PRIMARY KEY/],
    ['ClickHouse', 'clickhouse', /ENGINE = MergeTree/],
    [
        'CockroachDB',
        'cockroachdb',
        /CREATE TYPE "public"\."order_status" AS ENUM/,
    ],
    ['Oracle', 'oracle', /VARCHAR2\(320/],
    ['Snowflake', 'snowflake', /NUMBER\(10, 2\)/],
    ['BigQuery', 'bigquery', /INT64/],
] as const;

test('an SQL script for each of the ten databases', async ({ page }) => {
    await openDiagram(page, fullDiagram());
    for (const [label, type, typical] of scripts) {
        await test.step(label, async () => {
            await chooseMenu(
                page,
                'Export',
                ...(type === 'postgresql' ? [] : ['Other databases']),
                label
            );
            const dialog = page.getByRole('dialog', { name: 'Export SQL' });
            await expect(dialog).toContainText(`${label} script`);
            const { name, content } = await downloadedFile(page, () =>
                dialog.getByRole('button', { name: 'Download .sql' }).click()
            );
            expect(name).toBe(`Shop-${type}.sql`);
            const sql = content.toString();
            for (const table of ['customers', 'orders', 'order_items']) {
                expect(sql).toMatch(
                    new RegExp(`CREATE TABLE [^\\n]*\\b${table}\\b`, 'i')
                );
            }
            expect(sql).toMatch(typical);
            expect(sql).not.toMatch(/undefined|NaN|\[object/);
            await dialog.getByRole('button', { name: 'Close' }).first().click();
            await expect(dialog).toBeHidden();
        });
    }
});

test('the SQL script can be copied', async ({ page }) => {
    await openDiagram(page, fullDiagram());
    await chooseMenu(page, 'Export', 'PostgreSQL');
    const dialog = page.getByRole('dialog', { name: 'Export SQL' });
    const { content } = await downloadedFile(page, () =>
        dialog.getByRole('button', { name: 'Download .sql' }).click()
    );
    await dialog.getByRole('button', { name: 'Copy to clipboard' }).click();
    await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()))
        .toBe(content.toString());
});

for (const [label, extension, type, firstBytes] of [
    ['PNG', 'png', 'image/png', '89504e47'],
    ['JPG', 'jpg', 'image/jpeg', 'ffd8ff'],
] as const) {
    test(`a ${label} picture`, async ({ page }) => {
        await openDiagram(page, fullDiagram());
        await chooseMenu(page, 'Export', label);
        const dialog = page.getByRole('dialog', { name: 'Export image' });
        const { name, content } = await downloadedFile(page, () =>
            dialog.getByRole('button', { name: 'Export', exact: true }).click()
        );
        expect(name).toBe(`Shop.${extension}`);
        expect(content.toString('hex')).toMatch(new RegExp(`^${firstBytes}`));
        const picture = await lookAtPicture(page, content, type);
        expect(picture.showsTables).toBe(true);
        // The whole diagram at four times its size
        expect(picture.width).toBeGreaterThan(4000);
    });
}

test('an SVG picture', async ({ page }) => {
    await openDiagram(page, fullDiagram());
    const { name, content } = await downloadedFile(page, () =>
        chooseMenu(page, 'Export', 'SVG')
    );
    expect(name).toBe('Shop.svg');
    const svg = content.toString();
    for (const text of ['customers', 'order_items', 'customer_id', 'People']) {
        expect(svg).toContain(text);
    }
    // It can be opened without a connection
    expect(svg).not.toMatch(/(href|src)="https?:|url\(["']?https?:/);
    const picture = await lookAtPicture(page, content, 'image/svg+xml');
    expect(picture.width).toBeGreaterThan(900);
    expect(picture.showsTables).toBe(true);
});

test('a DBML file', async ({ page }) => {
    await openDiagram(page, fullDiagram());
    const { name, content } = await downloadedFile(page, () =>
        chooseMenu(page, 'Export', 'DBML')
    );
    expect(name).toBe('Shop.dbml');
    const dbml = content.toString();
    for (const table of ['customers', 'orders', 'order_items']) {
        expect(dbml).toMatch(new RegExp(`^Table .*\\b${table}\\b.*{$`, 'm'));
    }
    expect(dbml).toMatch(/^Enum .*order_status/m);
    expect(dbml).toMatch(/^Ref .*customer_id/m);
    expect(dbml).toContain('delete: cascade');
});
