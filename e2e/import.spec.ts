import type { Locator, Page } from '@playwright/test';
import {
    chooseMenu,
    column,
    diagram,
    expect,
    expectStored,
    openDiagram,
    openEmptyApp,
    readDiagram,
    shopDiagram,
    storeDiagrams,
    table,
    tableOnCanvas,
    tablesOnCanvas,
    test,
    viewIsAtRest,
    type TestDiagram,
} from './support';

// --- What is imported -----------------------------------------------------

const metadataColumn = (path: string, type: string, nullable = true) => {
    const [schema, table, name] = path.split('.');
    return { schema, table, name, type, nullable, ordinal_position: 1 };
};

/** As the query for PostgreSQL returns it */
const postgresResult = {
    database_name: 'library',
    tables: [
        { schema: 'public', table: 'books', type: 'TABLE' },
        { schema: 'public', table: 'authors', type: 'TABLE' },
        { schema: 'billing', table: 'invoices', type: 'TABLE' },
    ],
    views: [
        {
            schema: 'public',
            view_name: 'titles',
            sources: [{ schema: 'public', table: 'books' }],
        },
    ],
    columns: [
        metadataColumn('public.books.id', 'integer', false),
        metadataColumn('public.books.author_id', 'integer'),
        metadataColumn('public.books.state', 'public.book_state'),
        metadataColumn('public.authors.id', 'integer', false),
        metadataColumn('billing.invoices.id', 'uuid', false),
        metadataColumn('public.titles.id', 'integer'),
    ],
    pk_info: [
        { schema: 'public', table: 'books', column: 'id' },
        { schema: 'public', table: 'authors', column: 'id' },
        { schema: 'billing', table: 'invoices', column: 'id' },
    ],
    fk_info: [
        {
            schema: 'public',
            table: 'books',
            column: 'author_id',
            foreign_key_name: 'books_author_fk',
            reference_schema: 'public',
            reference_table: 'authors',
            reference_column: 'id',
            fk_def: 'FOREIGN KEY (author_id) REFERENCES authors(id)',
        },
    ],
    indexes: [],
    check_constraints: [],
    custom_types: [
        {
            schema: 'public',
            type: 'book_state',
            kind: 'enum',
            values: ['new', 'lent'],
        },
    ],
};

/** As the query for MySQL returns it: 60 tables in a row, and no schemas */
const mysqlResult = {
    database_name: 'big',
    quote: '"',
    tables: Array.from({ length: 60 }, (_, i) => ({ table: `table_${i}` })),
    views: [{ view_name: 'summary' }],
    columns: Array.from({ length: 60 }, (_, i) => [
        { table: `table_${i}`, name: 'id', type: 'int', ordinal_position: 1 },
        { table: `table_${i}`, name: 'last', type: 'int', ordinal_position: 2 },
    ]).flat(),
    pk_info: Array.from({ length: 60 }, (_, i) => ({
        table: `table_${i}`,
        column: 'id',
    })),
    fk_info: Array.from({ length: 59 }, (_, i) => ({
        table: `table_${i + 1}`,
        column: 'last',
        foreign_key_name: `fk_${i + 1}`,
        reference_table: `table_${i}`,
        reference_column: 'id',
    })),
    indexes: [],
};

const mysqlScript = `
CREATE TABLE \`users\` (
  \`id\` int NOT NULL AUTO_INCREMENT,
  \`email\` varchar(120) NOT NULL,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`email\` (\`email\`)
) ENGINE=InnoDB;

CREATE TABLE \`posts\` (
  \`id\` int NOT NULL,
  \`user_id\` int DEFAULT NULL,
  PRIMARY KEY (\`id\`),
  CONSTRAINT \`posts_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
) ENGINE=InnoDB;
`;

const dbml = `Table blog.users {
  id int [pk]
  email varchar(120)

  indexes {
    \`lower(email)\`
  }
}

Table blog.posts {
  id int [pk]
  user_id int [ref: > blog.users.id]
}
`;

// --- Using the dialogs ----------------------------------------------------

/** The names of the import methods, on the start screen and in the dialog */
type Method = 'Metadata query' | 'SQL script' | 'DBML';

const openNewImport = async (
    page: Page,
    database: string
): Promise<Locator> => {
    const dialog = await openEmptyApp(page);
    await dialog.getByRole('radio', { name: database, exact: true }).click();
    await dialog.getByRole('button', { name: /^Metadata query/ }).click();
    return dialog;
};

/** Puts the text in the place of what the editor holds, like Ctrl+A, Ctrl+V */
const paste = async (
    page: Page,
    dialog: Locator,
    text: string
): Promise<void> => {
    // The first editor shows an example. The tests share one clipboard, so the
    // text comes with the event.
    const editor = dialog.locator('.monaco-editor textarea').last();
    await editor.focus();
    await page.keyboard.press('ControlOrMeta+A');
    await editor.evaluate((element, text) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData('text/plain', text);
        element.dispatchEvent(
            new ClipboardEvent('paste', {
                clipboardData,
                bubbles: true,
                cancelable: true,
            })
        );
    }, text);
};

const openFile = async (
    page: Page,
    dialog: Locator,
    name: string,
    buffer: Buffer
): Promise<void> => {
    const chooser = page.waitForEvent('filechooser');
    await dialog.getByRole('button', { name: 'Open file' }).click();
    await (await chooser).setFiles({ name, mimeType: '', buffer });
};

const dropFile = (target: Locator, name: string, text: string): Promise<void> =>
    target.evaluate(
        (element, [name, text]) => {
            const dataTransfer = new DataTransfer();
            dataTransfer.items.add(new File([text], name));
            for (const type of ['dragover', 'drop']) {
                element.dispatchEvent(
                    new DragEvent(type, {
                        dataTransfer,
                        bubbles: true,
                        cancelable: true,
                    })
                );
            }
        },
        [name, text]
    );

const importButton = (dialog: Locator): Locator =>
    dialog.getByRole('button', { name: 'Import', exact: true });

const chooseMethod = (dialog: Locator, name: Method): Promise<void> =>
    dialog.getByRole('tab', { name }).click();

const expectMethod = (dialog: Locator, name: Method): Promise<void> =>
    expect(dialog.getByRole('tab', { name, selected: true })).toBeVisible();

/** The columns and relationships of a diagram as lines of text */
const linesOf = ({ tables, relationships }: TestDiagram): string[] => {
    const paths = new Map(
        tables.flatMap(({ schema, name, fields }) =>
            fields.map((field) => [
                field.id,
                [schema, name, field.name].filter(Boolean).join('.'),
            ])
        )
    );
    return [
        ...tables.flatMap(({ fields }) =>
            fields.map(
                ({ id, type, primaryKey }) =>
                    `${paths.get(id)} ${type.name}${primaryKey ? ' PK' : ''}`
            )
        ),
        ...relationships.map(
            ({ targetFieldId, sourceFieldId, onDelete }) =>
                `${paths.get(targetFieldId)} -> ${paths.get(sourceFieldId)}${onDelete ? ` ${onDelete}` : ''}`
        ),
    ].sort();
};

// --- New diagrams ---------------------------------------------------------

test('imports the result of the query as a new diagram', async ({ page }) => {
    const dialog = await openNewImport(page, 'PostgreSQL');
    await expectMethod(dialog, 'Metadata query');
    await expect(importButton(dialog)).toBeDisabled();
    await paste(page, dialog, JSON.stringify(postgresResult));

    const status = dialog.getByRole('status');
    await expect(status).toContainText('Tables: 3');
    await expect(status).toContainText('Columns: 6');
    await expect(status).toContainText('Relationships: 1');
    await expect(status).toContainText('Views: 1');
    await importButton(dialog).click();

    await expect(dialog).toBeHidden();
    // Those of the other schema as well
    await expect(tablesOnCanvas(page)).toHaveCount(4);
    await expect(tableOnCanvas(page, 'invoices')).toBeVisible();
    const stored = await readDiagram(page);
    expect(stored).toMatchObject({
        name: 'library',
        databaseType: 'postgresql',
    });
    expect(linesOf(stored)).toEqual([
        'billing.invoices.id uuid PK',
        'public.authors.id int PK',
        'public.books.author_id -> public.authors.id',
        'public.books.author_id int',
        'public.books.id int PK',
        'public.books.state book_state',
        'public.titles.id int',
    ]);
    expect(stored.customTypes).toMatchObject([
        { schema: 'public', name: 'book_state', values: ['new', 'lent'] },
    ]);
});

test('imports an SQL script as a new diagram', async ({ page }) => {
    const dialog = await openNewImport(page, 'MySQL');
    await paste(page, dialog, mysqlScript);
    // The text itself shows what it is
    await expectMethod(dialog, 'SQL script');
    await expect(dialog.getByRole('status')).toContainText('Tables: 2');
    await importButton(dialog).click();

    await expect(dialog).toBeHidden();
    await expect(tablesOnCanvas(page)).toHaveCount(2);
    const stored = await readDiagram(page);
    expect(stored.databaseType).toBe('mysql');
    expect(linesOf(stored)).toEqual([
        'posts.id int PK',
        'posts.user_id -> users.id cascade',
        'posts.user_id int',
        'users.email varchar',
        'users.id int PK',
    ]);
});

test('opens files, however they are written', async ({ page }) => {
    const dialog = await openNewImport(page, 'MySQL');
    const status = dialog.getByRole('status');

    // As Windows PowerShell writes the output of mysqldump
    await openFile(
        page,
        dialog,
        'schema_export.sql',
        Buffer.from(`\ufeff${mysqlScript}`, 'utf16le')
    );
    await expectMethod(dialog, 'SQL script');
    await expect(status).toContainText('Columns: 4');

    await openFile(page, dialog, 'blog.dbml', Buffer.from(dbml));
    await expectMethod(dialog, 'DBML');
    await expect(status.first()).toContainText('Relationships: 1');
    await expect(status.last()).toContainText('lower(email)');

    // Beside the editor, as there is no better place to miss
    await dropFile(
        dialog.getByRole('heading', { name: 'Import your database' }),
        'result.json',
        JSON.stringify({ ...mysqlResult, tables: [{ table: 'table_0' }] })
    );
    await expectMethod(dialog, 'Metadata query');
    await expect(status).toContainText('Tables: 1');
    await importButton(dialog).click();

    await expect(dialog).toBeHidden();
    await expect(tableOnCanvas(page, 'table_0')).toBeVisible();
    expect(linesOf(await readDiagram(page))).toEqual([
        'table_0.id int PK',
        'table_0.last int',
    ]);
});

test('lets you choose among the tables of a big database', async ({ page }) => {
    const dialog = await openNewImport(page, 'MySQL');
    await paste(page, dialog, JSON.stringify(mysqlResult));
    await expect(dialog.getByRole('status')).toContainText('Tables: 60');
    await importButton(dialog).click();

    await expect(
        dialog.getByRole('heading', { name: 'Select tables to import' })
    ).toBeVisible();
    const selected = dialog.getByRole('status');
    const checkbox = (name: string) =>
        dialog.getByRole('checkbox', { name, exact: true });
    const search = dialog.getByRole('searchbox', { name: 'Search by name' });
    await expect(selected).toHaveText('Selected: 61');
    await expect(checkbox('table_0')).toBeChecked();

    await search.fill('sum');
    // Only the name, as there is no schema
    await expect(checkbox('summary')).toBeChecked();
    await checkbox('All views: 1').click();
    await expect(selected).toHaveText('Selected: 60');
    await search.fill('');
    await checkbox('All tables: 60').click();
    await expect(selected).toHaveText('Selected: 0');
    await expect(importButton(dialog)).toBeDisabled();

    // 1 and 10 to 19
    await search.fill(' TABLE_1');
    await checkbox('All tables: 11').click();
    await checkbox('table_15').click();
    await expect(selected).toHaveText('Selected: 10');
    await expect(checkbox('All tables: 11')).toBeChecked({
        indeterminate: true,
    });
    await search.fill('nowhere');
    await expect(dialog).toContainText('Nothing matches "nowhere".');
    await importButton(dialog).click();

    await expect(dialog).toBeHidden();
    await expect(tablesOnCanvas(page)).toHaveCount(10);
    // A relationship needs both of its tables
    expect(
        linesOf(await readDiagram(page)).filter((line) => line.includes('->'))
    ).toEqual(
        [11, 12, 13, 14, 17, 18, 19].map(
            (i) => `table_${i}.last -> table_${i - 1}.id`
        )
    );
});

test('imports a JSON file in which ids are used twice', async ({ page }) => {
    const dialog = await openEmptyApp(page);
    await dialog.getByRole('button', { name: 'Import from file' }).click();
    const importing = page.getByRole('dialog', { name: 'Import diagram' });
    const columns = [column('orders', 'id', 'bigint', { primaryKey: true })];
    await importing.locator('input[type=file]').setInputFiles({
        name: 'copy.json',
        mimeType: 'application/json',
        buffer: Buffer.from(
            JSON.stringify(
                diagram({
                    name: 'Copied by hand',
                    tables: [
                        table('orders', columns),
                        table('orders', columns, {
                            name: 'old_orders',
                            schema: 'archive',
                            x: 400,
                        }),
                    ],
                })
            )
        ),
    });
    await importButton(importing).click();

    await expect(importing).toBeHidden();
    await expect(
        page.getByText('Diagram imported with repairs', { exact: true })
    ).toBeVisible();
    await expect(tableOnCanvas(page, 'orders')).toBeVisible();
    await expect(tableOnCanvas(page, 'old_orders')).toBeVisible();
    expect(linesOf(await readDiagram(page))).toEqual([
        'archive.old_orders.id bigint PK',
        'public.orders.id bigint PK',
    ]);
});

// --- Into the open diagram ------------------------------------------------

/** The new tables are selected and in view, the others are neither */
const expectToBeSelected = async (
    page: Page,
    ...names: string[]
): Promise<void> => {
    await expect(page.locator('.react-flow__node-table.selected')).toHaveCount(
        names.length
    );
    await viewIsAtRest(page);
    for (const name of names) {
        const node = tableOnCanvas(page, name).and(page.locator('.selected'));
        // All of it, apart from rounding
        await expect(node).toBeInViewport({ ratio: 0.999 });
    }
};

test('adds DBML to the open diagram, and one undo takes it back', async ({
    page,
}) => {
    // Opens with one of its two schemas in view, so a filter is active
    const shop = shopDiagram();
    shop.tables[2].schema = 'stock';
    await storeDiagrams(page, shop);
    await page.goto(`/schemadesign/diagrams/${shop.id}`);
    await expect(tableOnCanvas(page, 'customers')).toBeVisible();
    await viewIsAtRest(page);
    const before = linesOf(await readDiagram(page));
    await chooseMenu(page, 'Import', 'DBML');
    const dialog = page.getByRole('dialog');
    await expectMethod(dialog, 'DBML');
    await paste(page, dialog, dbml);
    const status = dialog.getByRole('status');
    await expect(status.first()).toContainText('Tables: 2');
    await expect(status.last()).toContainText('Warnings: 1');
    await expect(status.last()).toContainText('lower(email)');

    // Neither of these throws a pasted text away
    await page.keyboard.press('Escape');
    await page.mouse.click(5, 5);
    await expect(dialog).toBeVisible();
    await importButton(dialog).click();
    await expect(dialog).toBeHidden();

    await expect(
        page.getByText('Imported with 1 warning(s)', { exact: true })
    ).toBeVisible();
    await expectToBeSelected(page, 'users', 'posts');
    const after = [
        ...before,
        'blog.posts.id int PK',
        'blog.posts.user_id -> blog.users.id',
        'blog.posts.user_id int',
        'blog.users.email varchar',
        'blog.users.id int PK',
    ].sort();
    await expectStored(page, (diagram) =>
        expect(linesOf(diagram)).toEqual(after)
    );

    await chooseMenu(page, 'Edit', 'Undo');
    await expectStored(page, (diagram) =>
        expect(linesOf(diagram)).toEqual(before)
    );
    await chooseMenu(page, 'Edit', 'Redo');
    await expectStored(page, (diagram) =>
        expect(linesOf(diagram)).toEqual(after)
    );
});

test('adds an SQL script to a diagram without a database', async ({ page }) => {
    await openDiagram(page, diagram({ databaseType: 'generic' }));
    await chooseMenu(page, 'Import', 'SQL');
    const dialog = page.getByRole('dialog');
    await paste(page, dialog, mysqlScript);
    await expect(dialog.getByRole('status').first()).toContainText('Tables: 2');
    await importButton(dialog).click();
    await expect(dialog).toBeHidden();

    await expectToBeSelected(page, 'users', 'posts');
    await expectStored(page, (diagram) => {
        expect(diagram.databaseType).toBe('generic');
        expect(diagram.relationships).toHaveLength(1);
    });
    await chooseMenu(page, 'Edit', 'Undo');
    await expect(tablesOnCanvas(page)).toHaveCount(0);
});

// --- Mistakes -------------------------------------------------------------

test('says what is wrong with a text and what to do', async ({ page }) => {
    const dialog = await openNewImport(page, 'PostgreSQL');
    const alert = dialog.getByRole('alert');
    const result = JSON.stringify(postgresResult);
    for (const [text, message] of [
        [result.slice(0, 700), /not complete.*Raise that limit/s],
        [JSON.stringify(mysqlResult), /comes from MySQL.*PostgreSQL is select/],
        ['WITH fk_info AS (SELECT 1) SELECT 2', /the query, not its result/],
        ['{"tables": [], "columns": []}', /contains no tables/],
        ['{"rows": 3}', /not the result of the query/],
    ] as const) {
        await paste(page, dialog, text);
        await expect(alert).toContainText(message);
        await expect(importButton(dialog)).toBeDisabled();
    }

    // Typed, so nothing chooses the method
    await paste(page, dialog, ' ');
    await page.keyboard.type('CREATE TABLE a (id int);');
    await expect(alert).toContainText('Choose "SQL script" to import it');
    await chooseMethod(dialog, 'SQL script');
    await expect(dialog.getByRole('status')).toContainText('Tables: 1');
    await expect(importButton(dialog)).toBeEnabled();

    await paste(page, dialog, 'Table a {\n  id int [ref: > b.id]\n}');
    await expectMethod(dialog, 'DBML');
    await expect(alert).toContainText(/Line 2.*'b' does not exist/s);
    await expect(importButton(dialog)).toBeDisabled();
});
