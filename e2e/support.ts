import {
    mkdir,
    mkdtemp,
    readdir,
    readFile,
    rm,
    utimes,
    writeFile,
} from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type * as Package from '../types/index';
import {
    test as base,
    expect,
    type BrowserContext,
    type Locator,
    type Page,
} from '@playwright/test';

export { expect };

/** Where the editor is in these tests, as in the project of a user */
export const ROUTE = '/schemadesign';

const folders = new WeakMap<BrowserContext, string>();

/** The folder with the diagram files of this test */
export const folderOf = (page: Page): string => folders.get(page.context())!;

/** Holds back every request that writes, until the result is called */
export const holdWrites = async (page: Page): Promise<() => Promise<void>> => {
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    const pattern = `**${ROUTE}/api/**`;
    await page.route(pattern, async (route) => {
        if (route.request().method() !== 'GET') await released;
        await route.continue();
    });
    return async () => release();
};

const isThisComputer = (url: string): boolean => {
    const { protocol, hostname } = new URL(url);
    return (
        ['data:', 'blob:', 'about:'].includes(protocol) ||
        ['localhost', '127.0.0.1', '[::1]'].includes(hostname)
    );
};

/**
 * Every test fails when the app throws or logs an error, and when it asks for
 * anything that is not on this computer. A test that provokes an error on
 * purpose names it: `test.use({ expectedErrors: [/saving failed/i] })`
 */
export const test = base.extend<{
    projectFolder: string;
    expectedErrors: RegExp[];
    noProblems: void;
}>({
    // Every test has a project and a server of its own, made from the package
    // as it is published
    // eslint-disable-next-line no-empty-pattern
    projectFolder: async ({}, runTest) => {
        const folder = await mkdtemp(path.join(tmpdir(), 'schemacanvas-e2e-'));
        await runTest(folder);
        await rm(folder, { recursive: true, force: true });
    },
    baseURL: async ({ projectFolder }, runTest) => {
        const built = new URL('../dist/index.js', import.meta.url).href;
        const { schemaCanvas } = (await import(built)) as typeof Package;
        const middleware = schemaCanvas({ root: projectFolder });
        const server = createServer((request, response) =>
            middleware(request, response, () => {
                response.statusCode = 404;
                response.end();
            })
        );
        await new Promise<void>((resolve) =>
            server.listen(0, 'localhost', resolve)
        );
        const { port } = server.address() as AddressInfo;
        await runTest(`http://localhost:${port}`);
        server.closeAllConnections();
        server.close();
    },
    context: async ({ context, projectFolder }, runTest) => {
        folders.set(context, path.join(projectFolder, 'schemadesign'));
        await runTest(context);
    },
    expectedErrors: [[], { option: true }],
    noProblems: [
        async ({ context, expectedErrors }, runTest) => {
            const problems: string[] = [];
            const report = (text: string) => {
                if (!expectedErrors.some((expected) => expected.test(text))) {
                    problems.push(text);
                }
            };

            context.on('weberror', (webError) => {
                const error = webError.error();
                report(`Page error: ${error.stack ?? error.message}`);
            });
            context.on('console', (message) => {
                if (message.type() === 'error') {
                    report(`Console error: ${message.text()}`);
                }
            });
            context.on('request', (request) => {
                if (!isThisComputer(request.url())) {
                    problems.push(`Request to ${request.url()}`);
                }
            });

            await runTest();

            expect(problems, 'errors and outside requests').toEqual([]);
        },
        { auto: true },
    ],
});

// --- Diagrams -------------------------------------------------------------

export interface TestField {
    id: string;
    name: string;
    type: { id: string; name: string };
    primaryKey: boolean;
    unique: boolean;
    nullable: boolean;
    increment?: boolean | null;
    isArray?: boolean | null;
    createdAt: number;
    characterMaximumLength?: string | null;
    precision?: number | null;
    scale?: number | null;
    default?: string | null;
    comments?: string | null;
}

export interface TestTable {
    id: string;
    name: string;
    schema?: string | null;
    x: number;
    y: number;
    fields: TestField[];
    indexes: {
        id: string;
        name: string;
        unique: boolean;
        fieldIds: string[];
        createdAt: number;
        type?: string | null;
        isPrimaryKey?: boolean | null;
    }[];
    checkConstraints?: { id: string; expression: string; createdAt: number }[];
    color: string;
    isView: boolean;
    createdAt: number;
    width?: number | null;
    comments?: string | null;
    order?: number | null;
    expanded?: boolean | null;
    parentAreaId?: string | null;
}

export interface TestRelationship {
    id: string;
    name: string;
    sourceSchema?: string | null;
    sourceTableId: string;
    targetSchema?: string | null;
    targetTableId: string;
    sourceFieldId: string;
    targetFieldId: string;
    sourceCardinality: 'one' | 'many';
    targetCardinality: 'one' | 'many';
    onDelete?: string | null;
    onUpdate?: string | null;
    createdAt: number;
}

export interface TestArea {
    id: string;
    name: string;
    x: number;
    y: number;
    width: number;
    height: number;
    color: string;
}

export interface TestNote extends Omit<TestArea, 'name'> {
    content: string;
}

export interface TestCustomType {
    id: string;
    schema?: string | null;
    name: string;
    kind: 'enum' | 'composite';
    values?: string[] | null;
}

/** Same shape as a diagram in the app and in its JSON export */
export interface TestDiagram {
    id: string;
    name: string;
    databaseType: string;
    tables: TestTable[];
    relationships: TestRelationship[];
    areas: TestArea[];
    notes: TestNote[];
    customTypes: TestCustomType[];
}

/** `column('users', 'id', 'bigint', { primaryKey: true })` has the id users.id */
export const column = (
    tableId: string,
    name: string,
    type = 'bigint',
    extra: Partial<TestField> = {}
): TestField => ({
    id: `${tableId}.${name}`,
    name,
    type: { id: type.replaceAll(' ', '_'), name: type },
    primaryKey: false,
    unique: !!extra.primaryKey,
    nullable: !extra.primaryKey,
    createdAt: 1,
    ...extra,
});

/** The name of the table is also its id */
export const table = (
    name: string,
    fields: TestField[],
    extra: Partial<TestTable> = {}
): TestTable => ({
    id: name,
    name,
    schema: 'public',
    x: 0,
    y: 0,
    fields,
    indexes: [],
    color: 'var(--color-tag-1)',
    isView: false,
    createdAt: 1,
    ...extra,
});

/** `relationship('users.id', 'orders.user_id')`: one user has many orders */
export const relationship = (
    source: string,
    target: string,
    extra: Partial<TestRelationship> = {}
): TestRelationship => {
    const sourceTableId = source.split('.')[0];
    const targetTableId = target.split('.')[0];
    return {
        id: `${source}-${target}`,
        name: `${targetTableId}_${sourceTableId}_fk`,
        sourceSchema: 'public',
        sourceTableId,
        targetSchema: 'public',
        targetTableId,
        sourceFieldId: source,
        targetFieldId: target,
        sourceCardinality: 'one',
        targetCardinality: 'many',
        createdAt: 1,
        ...extra,
    };
};

export const diagram = (extra: Partial<TestDiagram> = {}): TestDiagram => ({
    id: 'test-diagram',
    name: 'Test diagram',
    databaseType: 'postgresql',
    tables: [],
    relationships: [],
    areas: [],
    notes: [],
    customTypes: [],
    ...extra,
});

/** A small shop: customers have orders, orders have items */
export const shopDiagram = (extra: Partial<TestDiagram> = {}): TestDiagram =>
    diagram({
        tables: [
            table(
                'customers',
                [
                    column('customers', 'id', 'bigint', { primaryKey: true }),
                    column('customers', 'email', 'text'),
                ],
                { x: 0, y: 0, color: 'var(--color-tag-3)', order: 0 }
            ),
            table(
                'orders',
                [
                    column('orders', 'id', 'bigint', { primaryKey: true }),
                    column('orders', 'customer_id'),
                ],
                { x: 420, y: 0, order: 1 }
            ),
            table(
                'order_items',
                [
                    column('order_items', 'id', 'bigint', {
                        primaryKey: true,
                    }),
                    column('order_items', 'order_id'),
                ],
                { x: 840, y: 0, order: 2 }
            ),
        ],
        relationships: [
            relationship('customers.id', 'orders.customer_id'),
            relationship('orders.id', 'order_items.order_id'),
        ],
        ...extra,
    });

/** One of everything that a diagram can hold */
export const fullDiagram = (extra: Partial<TestDiagram> = {}): TestDiagram =>
    diagram({
        name: 'Shop',
        tables: [
            table(
                'customers',
                [
                    column('customers', 'id', 'bigint', {
                        primaryKey: true,
                        increment: true,
                    }),
                    column('customers', 'email', 'varchar', {
                        characterMaximumLength: '320',
                        nullable: false,
                        unique: true,
                        comments: 'Where the invoice goes',
                    }),
                ],
                {
                    x: 40,
                    y: 80,
                    color: 'var(--color-tag-3)',
                    order: 0,
                    comments: 'People who buy',
                    parentAreaId: 'people',
                }
            ),
            table(
                'orders',
                [
                    column('orders', 'id', 'bigint', {
                        primaryKey: true,
                        increment: true,
                    }),
                    column('orders', 'customer_id', 'bigint', {
                        nullable: false,
                    }),
                    column('orders', 'status', 'order_status', {
                        nullable: false,
                    }),
                    column('orders', 'total', 'numeric', {
                        precision: 10,
                        scale: 2,
                        default: '0',
                    }),
                ],
                {
                    x: 480,
                    y: 80,
                    order: 1,
                    width: 337,
                    indexes: [
                        {
                            id: 'orders-by-customer',
                            name: 'orders_by_customer',
                            unique: false,
                            fieldIds: ['orders.customer_id', 'orders.status'],
                            createdAt: 1,
                            type: 'btree',
                        },
                    ],
                    checkConstraints: [
                        {
                            id: 'orders-total',
                            expression: 'total >= 0',
                            createdAt: 1,
                        },
                    ],
                }
            ),
            table(
                'order_items',
                [
                    column('order_items', 'order_id', 'bigint', {
                        primaryKey: true,
                        unique: false,
                    }),
                    column('order_items', 'line', 'integer', {
                        primaryKey: true,
                        unique: false,
                    }),
                ],
                { x: 940, y: 80, color: 'var(--color-tag-6)', order: 2 }
            ),
            table(
                'open_orders',
                [column('open_orders', 'order_id'), column('open_orders', 'n')],
                { x: 480, y: 400, order: 3, isView: true }
            ),
        ],
        relationships: [
            relationship('customers.id', 'orders.customer_id'),
            relationship('orders.id', 'order_items.order_id', {
                onDelete: 'cascade',
            }),
        ],
        areas: [
            {
                id: 'people',
                name: 'People',
                x: 0,
                y: 0,
                width: 320,
                height: 260,
                color: 'var(--color-tag-2)',
            },
        ],
        notes: [
            {
                id: 'note',
                content: 'Ask **sales** about refunds',
                x: 940,
                y: 400,
                width: 220,
                height: 140,
                color: 'var(--color-tag-2)',
            },
        ],
        customTypes: [
            {
                id: 'order_status',
                schema: 'public',
                name: 'order_status',
                kind: 'enum',
                values: ['new', 'paid', 'sent'],
            },
        ],
        ...extra,
    });

// --- The app and its database ---------------------------------------------

/** First start: there is no diagram yet, so the app asks for a database */
export const openEmptyApp = async (page: Page): Promise<Locator> => {
    await page.goto('/schemadesign');
    const dialog = page.getByRole('dialog');
    // The app shows it after it has created and searched its own database
    await expect(dialog.getByRole('radio', { name: 'MySQL' })).toBeVisible();
    return dialog;
};

/** Creates an empty diagram like a new user; `database` as in the dialog */
export const createDiagram = async (
    page: Page,
    database = 'PostgreSQL'
): Promise<void> => {
    const dialog = await openEmptyApp(page);
    await dialog.getByRole('radio', { name: database, exact: true }).click();
    await dialog.getByRole('button', { name: 'Empty diagram' }).click();
    await page.waitForURL(/\/diagrams\/.+/);
    await expect(page.locator('.react-flow__pane')).toBeVisible();
    await expect(dialog).toBeHidden();
};

/** Writes diagrams into the project, without opening one */
export const storeDiagrams = async (
    page: Page,
    ...diagrams: TestDiagram[]
): Promise<void> => {
    const folder = folderOf(page);
    await mkdir(folder, { recursive: true });
    const now = Date.now();
    for (const [index, diagram] of diagrams.entries()) {
        const file = path.join(folder, `${diagram.id}.schema.json`);
        await writeFile(file, JSON.stringify(diagram));
        // The first one is the most recently changed one
        const time = new Date(now - index * 60_000);
        await utimes(file, time, time);
    }
};

/** Waits until the canvas shows the diagram and has zoomed to its size */
export const diagramIsOpen = async (
    page: Page,
    { tables }: Pick<TestDiagram, 'tables'>
): Promise<void> => {
    await expect(page.locator('.react-flow__pane')).toBeVisible();
    await expect(tablesOnCanvas(page)).toHaveCount(tables.length);
    if (tables.length > 0) {
        await expect
            .poll(async () => (await viewOf(page)).zoom)
            .toBeLessThanOrEqual(0.8);
        await viewIsAtRest(page);
    }
};

/** Stores a ready-made diagram and opens it in the editor */
export const openDiagram = async (
    page: Page,
    diagram: TestDiagram
): Promise<void> => {
    await storeDiagrams(page, diagram);
    await page.goto(`/schemadesign/diagrams/${diagram.id}`);
    await diagramIsOpen(page, diagram);
};

/** What is stored now. The app saves on its own shortly after each change. */
export const readDiagram = async (
    page: Page,
    id = new URL(page.url()).pathname.split('/').at(-1)
): Promise<TestDiagram> => {
    const folder = folderOf(page);
    for (const file of await readdir(folder)) {
        if (!file.endsWith('.schema.json')) continue;
        const text = await readFile(path.join(folder, file), 'utf8');
        const stored = JSON.parse(text) as TestDiagram;
        if (stored.id === id) {
            // The order in the file has no meaning
            const byId = <T extends { id: string }>(items: T[]) =>
                items.sort((a, b) => (a.id < b.id ? -1 : 1));
            byId(stored.tables);
            byId(stored.relationships);
            return stored;
        }
    }
    return {
        tables: [],
        relationships: [],
        areas: [],
        notes: [],
        customTypes: [],
    } as unknown as TestDiagram;
};

// --- Using the editor -----------------------------------------------------

/** Chooses from the main menu: `chooseMenu(page, 'Edit', 'Undo')` */
export const chooseMenu = async (
    page: Page,
    ...path: (string | RegExp)[]
): Promise<void> => {
    await page.getByRole('button', { name: 'Main menu' }).click();
    const menus = page.locator('[role=menu][data-state=open]');
    for (const [index, name] of path.entries()) {
        // By its level, because hovering opens the next menu after a moment.
        // An entry with a check mark has a role of its own.
        const item = menus
            .nth(index)
            .locator('[role^="menuitem"]')
            .filter({ hasText: name })
            .first();
        if (index === path.length - 1) {
            const staysOpen =
                (await item.getAttribute('role')) === 'menuitemcheckbox';
            await item.click();
            if (staysOpen) await page.keyboard.press('Escape');
        } else {
            await item.hover();
            await item.press('ArrowRight');
        }
    }
    await expect(menus).toHaveCount(0);
};

/** Waits until the app has saved a diagram that passes the check */
export const expectStored = (
    page: Page,
    check: (diagram: TestDiagram) => void
): Promise<void> =>
    expect(async () => check(await readDiagram(page))).toPass({
        timeout: 10_000,
    });

/** The panel on the left: what is in the diagram, as a list or as code */
export const explorer = (page: Page): Locator =>
    page.getByRole('region', { name: 'Explorer', exact: true });

/** The panel on the right: the properties of what is selected */
export const inspector = (page: Page): Locator =>
    page.getByRole('region', { name: 'Properties', exact: true });

export const openTab = (page: Page, name: 'Objects' | 'Code'): Promise<void> =>
    explorer(page).getByRole('tab', { name, exact: true }).click();

/** A button at the left edge of the canvas: adds something or arranges it */
export const canvasTool = (page: Page, name: string): Locator =>
    page
        .getByRole('toolbar', { name: 'Canvas tools' })
        .getByRole('button', { name, exact: true });

/** Undo, zoom, mini map and full screen, below the canvas */
export const statusBar = (page: Page): Locator =>
    page.getByRole('toolbar', { name: 'Status bar' });

const asWholeText = (text: string) =>
    new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);

export const tablesOnCanvas = (page: Page): Locator =>
    page.locator('.react-flow__node-table');

export const tableOnCanvas = (page: Page, name: string): Locator =>
    tablesOnCanvas(page).filter({
        has: page.locator('label', { hasText: asWholeText(name) }),
    });

/** The tile that shows the colour of a table, on the canvas or in a list */
export const colorOf = (element: Locator): Locator =>
    element.locator('[style*="background-color"]').first();

export const columnOnCanvas = (
    page: Page,
    tableName: string,
    name: string
): Locator =>
    tableOnCanvas(page, tableName)
        .locator('.h-8')
        .filter({
            has: page.locator('span', { hasText: asWholeText(name) }),
        });

export const relationshipsOnCanvas = (page: Page): Locator =>
    page.locator('.react-flow__edge-relationship-edge');

export interface Point {
    x: number;
    y: number;
}

/** Which part of the canvas is in view */
export const viewOf = (page: Page): Promise<Point & { zoom: number }> =>
    page.locator('.react-flow__viewport').evaluate((viewport) => {
        const { a, e, f } = new DOMMatrix(getComputedStyle(viewport).transform);
        return { x: e, y: f, zoom: a };
    });

/** Waits for the end of an animation, for example after "Show all" */
export const viewIsAtRest = (page: Page): Promise<void> =>
    page.locator('.react-flow__viewport').evaluate(
        (viewport) =>
            new Promise<void>((resolve) => {
                let last = '';
                let sameFrames = 0;
                const look = () => {
                    const { transform } = getComputedStyle(viewport);
                    sameFrames = transform === last ? sameFrames + 1 : 0;
                    last = transform;
                    if (sameFrames < 10) requestAnimationFrame(look);
                    else resolve();
                };
                look();
            })
    );

/** Lets the app react to what the mouse or keyboard did, as a person would */
export const nextFrame = (page: Page): Promise<void> =>
    page.evaluate(
        () =>
            new Promise<void>((resolve) =>
                requestAnimationFrame(() =>
                    requestAnimationFrame(() => resolve())
                )
            )
    );

/** Where to grab a table: on its header, next to the name */
export const headerOf = async (tableNode: Locator): Promise<Point> => {
    const box = (await tableNode.boundingBox())!;
    return { x: box.x + 16, y: box.y + 22 };
};

export const centerOf = async (element: Locator): Promise<Point> => {
    const box = (await element.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** A place on the canvas with nothing on it, and with room for a new note */
export const emptySpot = (page: Page): Promise<Point> =>
    page.evaluate(() => {
        const isEmpty = (x: number, y: number) =>
            document
                .elementFromPoint(x, y)
                ?.classList.contains('react-flow__pane');
        for (let y = 780; y > 100; y -= 20) {
            for (let x = 1100; x > 380; x -= 20) {
                const corners = [
                    [x, y],
                    [x + 160, y],
                    [x, y + 100],
                    [x + 160, y + 100],
                ];
                if (corners.every(([x, y]) => isEmpty(x, y))) return { x, y };
            }
        }
        throw new Error('There is no empty spot on the canvas');
    });

export const clickEmptySpot = async (
    page: Page,
    options: { button?: 'left' | 'right' } = {}
): Promise<void> => {
    const { x, y } = await emptySpot(page);
    await page.mouse.click(x, y, options);
};

/** Presses the mouse button at the first point and lets it go at the last */
export const dragAlong = async (
    page: Page,
    ...points: Point[]
): Promise<void> => {
    await page.mouse.move(points[0].x, points[0].y);
    await nextFrame(page);
    await page.mouse.down();
    // A drag begins with the first small movement of the mouse
    await page.mouse.move(points[0].x + 2, points[0].y);
    for (const { x, y } of points.slice(1)) {
        await page.mouse.move(x - 1, y, { steps: 10 });
        // What is under the mouse now may show that it accepts the drop
        await nextFrame(page);
        await page.mouse.move(x, y);
        await nextFrame(page);
    }
    await page.mouse.up();
};

export const selectTables = async (
    page: Page,
    ...names: string[]
): Promise<void> => {
    for (const [index, name] of names.entries()) {
        const { x, y } = await headerOf(tableOnCanvas(page, name));
        if (index === 1) {
            await page.keyboard.down('Shift');
            await nextFrame(page);
        }
        await page.mouse.click(x, y);
    }
    if (names.length > 1) await page.keyboard.up('Shift');
    await expect(page.locator('.react-flow__node.selected')).toHaveCount(
        names.length
    );
};
