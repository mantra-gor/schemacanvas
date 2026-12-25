import { describe, expect, it } from 'vitest';
import type { ObjectRow, ObjectSection } from '../object-tree';
import {
    getItemForKey,
    getRowRange,
    getScrollTopFor,
    layOutTree,
} from '../tree-layout';

const LINE = 32;

const row = (id: string): ObjectRow => ({
    key: `table:${id}`,
    kind: 'table',
    id,
    name: id,
    tableIds: [id],
    isHidden: false,
});

const group = (key: string, ids: string[]) => ({
    key,
    name: key,
    rows: ids.map(row),
    hiddenCount: 0,
});

const tables: ObjectSection = {
    id: 'tables',
    key: 'section:tables',
    grouping: 'schema',
    groups: [group('public', ['a', 'b']), group('sales', ['c'])],
    count: 3,
    hiddenCount: 0,
};
const views: ObjectSection = {
    id: 'views',
    key: 'section:views',
    grouping: 'none',
    groups: [],
    count: 0,
    hiddenCount: 0,
};
const many: ObjectSection = {
    ...tables,
    grouping: 'none',
    groups: [
        group(
            'all',
            Array.from({ length: 1000 }, (_, index) => `t${index}`)
        ),
    ],
    count: 1000,
};

const layOut = (closed: string[] = []) =>
    layOutTree([tables, views], LINE, (key) => !closed.includes(key));
const keys = (closed?: string[]) => layOut(closed).items.map(({ key }) => key);

describe('layOutTree', () => {
    it('puts one line below the other', () => {
        const { items } = layOut();

        expect(items.map(({ key, top }) => [key, top])).toEqual([
            ['section:tables', 0],
            ['public', 1 * LINE],
            ['table:a', 2 * LINE],
            ['table:b', 3 * LINE],
            ['sales', 4 * LINE],
            ['table:c', 5 * LINE],
            // A gap follows the last row
            ['section:views', 6 * LINE + 8],
        ]);
    });

    it('keeps a line for the hint in an empty section', () => {
        const { sections, height } = layOut();

        expect(sections[1].height).toBe(2 * LINE + 8);
        expect(height).toBe(8 * LINE + 16);
    });

    it('leaves out what is below a closed heading', () => {
        expect(keys(['public'])).toEqual([
            'section:tables',
            'public',
            'sales',
            'table:c',
            'section:views',
        ]);
        expect(keys(['section:tables'])).toEqual([
            'section:tables',
            'section:views',
        ]);
    });
});

describe('getRowRange', () => {
    const { sections } = layOutTree([many], LINE, () => true);
    const range = (top: number) =>
        getRowRange(sections[0].groups[0], LINE, { top, height: 10 * LINE });

    it('contains the rows on screen and a few more', () => {
        expect(range(0)).toEqual({ first: 0, end: 15 });
        expect(range(101 * LINE)).toEqual({ first: 94, end: 116 });
        expect(range(995 * LINE)).toEqual({ first: 988, end: 1000 });
    });

    it('is empty for a closed group', () => {
        const closed = layOutTree([tables], LINE, (key) => key !== 'public');

        expect(
            getRowRange(closed.sections[0].groups[0], LINE, {
                top: 0,
                height: 1000,
            })
        ).toEqual({ first: 0, end: 0 });
    });
});

describe('getScrollTopFor', () => {
    const { items } = layOutTree([many], LINE, () => true);
    const scrollTop = (key: string, top: number) =>
        getScrollTopFor(items.find((item) => item.key === key)!, LINE, {
            top,
            height: 10 * LINE,
        });

    it('does not move for a line that is on screen', () => {
        expect(scrollTop('table:t105', 100 * LINE)).toBe(100 * LINE);
    });

    it('scrolls up until the line is below its heading', () => {
        // The line has index 51, and the heading takes the place above it
        expect(scrollTop('table:t50', 100 * LINE)).toBe(50 * LINE);
        expect(scrollTop('table:t100', 101 * LINE)).toBe(100 * LINE);
    });

    it('scrolls down until the line is the last one', () => {
        expect(scrollTop('table:t200', 100 * LINE)).toBe(192 * LINE);
    });

    it('never scrolls above the start', () => {
        expect(scrollTop('table:t0', 5 * LINE)).toBe(0);
    });
});

describe('getItemForKey', () => {
    const { items } = layOut();
    const go = (from: string, key: string) =>
        getItemForKey(items, from, key)?.key;

    it('goes up and down through all lines', () => {
        expect(go('public', 'ArrowDown')).toBe('table:a');
        expect(go('sales', 'ArrowUp')).toBe('table:b');
        expect(go('section:tables', 'ArrowUp')).toBeUndefined();
        expect(go('section:views', 'ArrowDown')).toBeUndefined();
        expect(go('table:b', 'Home')).toBe('section:tables');
        expect(go('table:b', 'End')).toBe('section:views');
    });

    it('goes to the heading and back to the first row', () => {
        expect(go('table:b', 'ArrowLeft')).toBe('public');
        expect(go('public', 'ArrowLeft')).toBe('section:tables');
        expect(go('public', 'ArrowRight')).toBe('table:a');
        expect(go('section:views', 'ArrowRight')).toBeUndefined();
    });

    it('knows no other keys and no other lines', () => {
        expect(go('public', 'x')).toBeUndefined();
        expect(go('table:gone', 'ArrowDown')).toBeUndefined();
    });
});
