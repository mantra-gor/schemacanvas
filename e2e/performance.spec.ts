import type { Page } from '@playwright/test';
import {
    column,
    diagram,
    expect,
    headerOf,
    readDiagram,
    relationship,
    storeDiagrams,
    table,
    tablesOnCanvas,
    test,
    viewIsAtRest,
    viewOf,
} from './support';

const TABLES = 500;
const RELATIONSHIPS = 650;

/**
 * The limits are several times what an ordinary computer needs, so that only
 * a real problem crosses them. The measured numbers are printed.
 */
const LIMITS = { usableMs: 15_000, averageFrameMs: 250 };

const large = (() => {
    const types = ['bigint', 'text', 'integer', 'timestamp', 'boolean'];
    const tables = Array.from({ length: TABLES }, (_, index) => {
        const name = `table_${index}`;
        return table(
            name,
            [
                column(name, 'id', 'bigint', { primaryKey: true }),
                column(name, 'parent_id'),
                column(name, 'other_id'),
                ...Array.from({ length: 3 + ((index * 7) % 8) }, (_, i) =>
                    column(name, `value_${i}`, types[(index + i) % 5])
                ),
            ],
            {
                x: (index % 25) * 320,
                y: Math.floor(index / 25) * 480,
                order: index,
            }
        );
    });
    const relationships = Array.from({ length: RELATIONSHIPS }, (_, index) => {
        const isFirst = index < TABLES - 1;
        const source = isFirst ? index + 1 : (index * 13) % TABLES;
        const target = Math.floor(source / 3);
        return relationship(
            `table_${target}.id`,
            `table_${source}.${isFirst ? 'parent_id' : 'other_id'}`
        );
    });
    return diagram({ id: 'large', name: 'Large', tables, relationships });
})();

// Recording every step for a trace would be measured as well
test.use({ trace: 'off' });

/** How long each frame took while something happened, in milliseconds */
const framesDuring = async (page: Page, action: () => Promise<void>) => {
    const recorder = await page.evaluateHandle(() => {
        const frames: number[] = [];
        let last = performance.now();
        const next = (now: number) => {
            frames.push(now - last);
            last = now;
            requestAnimationFrame(next);
        };
        requestAnimationFrame(next);
        return frames;
    });
    await action();
    const frames = (await recorder.jsonValue()).slice(1);
    const average = frames.reduce((sum, ms) => sum + ms, 0) / frames.length;
    return { average, slowest: Math.max(...frames) };
};

const record = (what: string, value: string) => {
    test.info().annotations.push({ type: what, description: value });
    console.log(`      ${TABLES} tables, ${what}: ${value}`);
};

test(`${TABLES} tables and ${RELATIONSHIPS} relationships`, async ({
    page,
}) => {
    await storeDiagrams(page, large);
    expect((await readDiagram(page, 'large')).tables).toHaveLength(TABLES);

    // Usable means that a click on a table is answered
    const start = Date.now();
    await page.goto('/schemadesign/diagrams/large');
    await expect(tablesOnCanvas(page).first()).toBeVisible();
    await viewIsAtRest(page);
    const { x, y } = await headerOf(tablesOnCanvas(page).nth(200));
    await page.mouse.click(x, y);
    await expect(page.locator('.react-flow__node.selected')).toHaveCount(1);
    const usableMs = Date.now() - start;
    record('usable after', `${(usableMs / 1000).toFixed(1)} s`);
    expect(usableMs).toBeLessThan(LIMITS.usableMs);

    const measure = async (what: string, action: () => Promise<void>) => {
        const { average, slowest } = await framesDuring(page, action);
        record(
            what,
            `${average.toFixed(0)} ms per frame, slowest ${slowest.toFixed(0)} ms`
        );
        expect(average).toBeLessThan(LIMITS.averageFrameMs);
    };
    const pan = async () => {
        for (let i = 0; i < 24; i++) {
            await page.mouse.wheel(i < 12 ? 80 : -80, i % 8 < 4 ? 60 : -60);
        }
    };
    const zoom = async (direction: 1 | -1) => {
        await page.keyboard.down('Control');
        for (let i = 0; i < 12; i++) await page.mouse.wheel(0, -20 * direction);
        await page.keyboard.up('Control');
        await viewIsAtRest(page);
    };

    await page.mouse.move(960, 450);
    const overview = await viewOf(page);
    await measure('panning with all of them in view', pan);
    await measure('zooming in', () => zoom(1));
    expect((await viewOf(page)).zoom).toBeGreaterThan(overview.zoom * 2);
    await measure('panning close up', pan);
    await measure('zooming out', () => zoom(-1));
    expect((await viewOf(page)).zoom).toBeCloseTo(overview.zoom, 1);
});
