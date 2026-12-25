import { describe, expect, it } from 'vitest';
import { compareTables, type DBTable } from '../db-table';

const table = (name: string, order?: number, isView = false) =>
    ({ id: name, name, order, isView }) as DBTable;

const sorted = (...tables: DBTable[]) =>
    [...tables].sort(compareTables).map(({ name }) => name);

describe('compareTables', () => {
    it('follows the order the user gave the tables', () => {
        expect(
            sorted(table('a', 2), table('b', 0), table('view', 1, true))
        ).toEqual(['b', 'view', 'a']);
    });

    it('puts tables before views and sorts by name without an order', () => {
        expect(
            sorted(
                table('a_view', undefined, true),
                table('item10'),
                table('item2'),
                table('Account')
            )
        ).toEqual(['Account', 'item2', 'item10', 'a_view']);
    });
});
