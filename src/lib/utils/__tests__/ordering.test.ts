import { describe, expect, it } from 'vitest';
import type { OrderedItem } from '../ordering';
import { compareByOrder, getOrderAfterMove } from '../ordering';

const byId = (a: OrderedItem, b: OrderedItem) => a.id.localeCompare(b.id);
const sort = (items: OrderedItem[]) =>
    [...items]
        .sort((a, b) => compareByOrder(a, b, byId))
        .map(({ id }) => id)
        .join('');

describe('compareByOrder', () => {
    it('puts ordered items first, including the one at position zero', () => {
        expect(
            sort([
                { id: 'a' },
                { id: 'b', order: 1 },
                { id: 'c', order: null },
                { id: 'd', order: 0 },
            ])
        ).toBe('dbac');
    });

    it('falls back when two items share a position', () => {
        expect(
            sort([
                { id: 'b', order: 2 },
                { id: 'a', order: 2 },
            ])
        ).toBe('ab');
    });
});

describe('getOrderAfterMove', () => {
    const items = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
    const order = (activeId: string, overId: string) =>
        [...getOrderAfterMove(items, activeId, overId).keys()].join('');

    it('moves down, up, and ignores unknown items', () => {
        expect(order('a', 'c')).toBe('bcad');
        expect(order('d', 'b')).toBe('adbc');
        expect(order('a', 'x')).toBe('abcd');
    });
});
