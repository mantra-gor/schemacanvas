import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Locator, Page } from '@playwright/test';
import {
    chooseMenu,
    expect,
    openEmptyApp,
    readDiagram,
    ROUTE,
    shopDiagram,
    storeDiagrams,
    tableOnCanvas,
    tablesOnCanvas,
    test,
} from './support';

const migrations = {
    'prisma/migrations/migration_lock.toml': 'provider = "mysql"',
    'prisma/migrations/20260101_first/migration.sql':
        'CREATE TABLE `authors` (`id` INTEGER NOT NULL AUTO_INCREMENT, `old` TEXT, PRIMARY KEY (`id`));',
    'prisma/migrations/20260201_second/migration.sql':
        'CREATE TABLE `books` (`id` INTEGER NOT NULL, `author_id` INTEGER NOT NULL, PRIMARY KEY (`id`), FOREIGN KEY (`author_id`) REFERENCES `authors`(`id`)); ALTER TABLE `authors` DROP COLUMN `old`;',
};

const writeProject = async (folder: string, files: Record<string, string>) => {
    for (const [name, text] of Object.entries(files)) {
        const file = path.join(folder, name);
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(file, text);
    }
};

const makeDatabase = (file: string) => {
    const database = new DatabaseSync(file);
    database.exec(
        'CREATE TABLE people (id INTEGER PRIMARY KEY, name TEXT); CREATE TABLE pets (id INTEGER PRIMARY KEY, person INTEGER REFERENCES people(id)); CREATE TABLE django_migrations (id INTEGER);'
    );
    database.close();
};

const importButton = (dialog: Locator) =>
    dialog.getByRole('button', { name: 'Import', exact: true });

const openFromStart = async (page: Page) => {
    const dialog = await openEmptyApp(page);
    await dialog.getByRole('button', { name: /^From this project/ }).click();
    await expect(
        dialog.getByRole('tab', { name: 'Project', selected: true })
    ).toBeVisible();
    return dialog;
};

test('makes a new diagram from the migrations of the project', async ({
    page,
    projectFolder,
}) => {
    await writeProject(projectFolder, migrations);
    const dialog = await openFromStart(page);
    await expect(importButton(dialog)).toBeDisabled();
    const source = dialog.getByRole('button', {
        name: 'prisma/migrations 2 SQL migrations',
    });
    await source.click();

    await expect(source).toHaveAttribute('aria-pressed', 'true');
    const status = dialog.getByRole('status');
    await expect(status).toContainText('Tables: 2');
    await expect(status).toContainText('Columns: 3');
    await expect(status).toContainText('Relationships: 1');
    await importButton(dialog).click();

    await expect(dialog).toBeHidden();
    await expect(tablesOnCanvas(page)).toHaveCount(2);
    // PostgreSQL was selected, but the project says something else
    expect((await readDiagram(page)).databaseType).toBe('mysql');
});

test('says which one to import when Prisma has the tables twice', async ({
    page,
    projectFolder,
}) => {
    await writeProject(projectFolder, {
        ...migrations,
        'prisma/schema.prisma':
            'datasource db {\n provider = "mysql"\n}\nmodel authors {\n id Int @id\n books books[]\n}\nmodel books {\n id Int @id\n author_id Int\n author authors @relation(fields: [author_id], references: [id])\n}',
    });
    const dialog = await openFromStart(page);
    await expect(
        dialog.getByRole('button', { name: /^prisma\/migrations/ })
    ).toContainText(
        'The same tables as prisma/schema.prisma. Import only one of them.'
    );
    const recommended = dialog.getByRole('button', { name: /Recommended/ });
    await expect(recommended).toHaveCount(1);
    await expect(recommended).toContainText('prisma/schema.prisma');
    await recommended.click();
    await expect(dialog.getByRole('status')).toContainText('Tables: 2');
    await importButton(dialog).click();
    await expect(tablesOnCanvas(page)).toHaveCount(2);
});

test('reads a database of the project into the open diagram', async ({
    page,
    projectFolder,
}) => {
    makeDatabase(path.join(projectFolder, 'dev.db'));
    const shop = { ...shopDiagram(), databaseType: 'sqlite' };
    await storeDiagrams(page, shop);
    await page.goto(`${ROUTE}/diagrams/${shop.id}`);
    await expect(tableOnCanvas(page, 'customers')).toBeVisible();
    await chooseMenu(page, 'Import', 'From this project');

    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Found no SQL migrations');
    await dialog.getByRole('button', { name: /dev\.db/ }).click();
    // Without the one that belongs to Django
    await expect(dialog.getByRole('status')).toContainText('Tables: 2');
    await importButton(dialog).click();

    await expect(dialog).toBeHidden();
    await expect(tableOnCanvas(page, 'pets')).toBeVisible();
    expect((await readDiagram(page)).tables.map(({ name }) => name)).toEqual(
        expect.arrayContaining(['customers', 'people', 'pets'])
    );
});

test.describe('when a database does not answer', () => {
    test.use({ expectedErrors: [/status of 502/] });

    test('says why and takes another address', async ({
        page,
        projectFolder,
    }) => {
        // Nothing listens on this port, and only the server knows the password
        await writeProject(projectFolder, {
            '.env': 'DATABASE_URL=mysql://root:hidden@localhost:1/shop',
            'package.json': '{}',
            'node_modules/mysql2/index.js':
                "exports.createConnection = () => ({ on() {}, connect: (done) => done(Object.assign(new Error('no'), { code: 'ECONNREFUSED' })) });",
        });
        makeDatabase(path.join(projectFolder, 'my.data'));
        const dialog = await openFromStart(page);
        const source = dialog.getByRole('button', { name: /root@localhost:1/ });
        await expect(source).toContainText('MySQL · .env, DATABASE_URL');
        await source.click();
        await expect(dialog.getByRole('alert')).toContainText(
            'Nothing answers at localhost:1.'
        );
        await expect(dialog).not.toContainText('hidden');
        await expect(importButton(dialog)).toBeDisabled();

        await dialog.getByLabel('Another database').fill('my.data');
        await dialog.getByRole('button', { name: 'Read', exact: true }).click();
        await expect(dialog.getByRole('alert')).toBeHidden();
        await expect(dialog.getByRole('status')).toContainText('Tables: 2');
        await importButton(dialog).click();
        await expect(tableOnCanvas(page, 'people')).toBeVisible();
        expect((await readDiagram(page)).databaseType).toBe('sqlite');
    });
});
