import { describe, expect, it } from 'vitest';
import type { DBField } from '../db-field';
import type { DBIndex } from '../db-index';
import {
    getTablePrimaryKeyFields,
    getTablePrimaryKeyIndex,
    reorderTableFields,
} from '../db-index';
import type { DBTable } from '../db-table';

const field = (name: string, primaryKey: boolean): DBField => ({
    id: name,
    name,
    type: { id: 'int', name: 'int' },
    primaryKey,
    unique: false,
    nullable: false,
    createdAt: 0,
});

/** Columns a and b are the key, c is not; `keyOrder` lists the key's index */
const table = (keyOrder?: string[]): DBTable => {
    const key: DBIndex = {
        id: 'key',
        name: 'my_key',
        unique: true,
        isPrimaryKey: true,
        fieldIds: keyOrder ?? [],
        createdAt: 0,
    };
    return {
        id: 't',
        name: 't',
        x: 0,
        y: 0,
        color: '#fff',
        isView: false,
        createdAt: 0,
        fields: [field('a', true), field('b', true), field('c', false)],
        indexes: keyOrder ? [key] : [],
    };
};

const names = (fields: DBField[]) => fields.map(({ name }) => name).join();

describe('order of a primary key', () => {
    it('is the order of the table without an index or with the same order', () => {
        expect(names(getTablePrimaryKeyFields(table()))).toBe('a,b');
        expect(names(getTablePrimaryKeyFields(table(['a', 'b'])))).toBe('a,b');
    });

    it('is its own when the key says so', () => {
        expect(names(getTablePrimaryKeyFields(table(['b', 'a'])))).toBe('b,a');
    });

    it('copes with an index that is out of date', () => {
        // c is no longer part of the key, a is new in it
        expect(names(getTablePrimaryKeyFields(table(['c', 'b'])))).toBe('a,b');
        expect(names(getTablePrimaryKeyFields(table(['gone'])))).toBe('a,b');
    });

    it('is used for the index of the key', () => {
        const index = getTablePrimaryKeyIndex({ table: table(['b', 'a']) });
        expect(index?.fieldIds).toEqual(['b', 'a']);
        expect(index?.name).toBe('my_key');
    });
});

describe('moving columns', () => {
    const moved = (source: DBTable) => {
        const [a, b, c] = source.fields;
        return { ...source, ...reorderTableFields(source, [c, b, a]) };
    };

    it('takes along a key in the order of the table', () => {
        const result = moved(table(['a', 'b']));
        expect(names(result.fields)).toBe('c,b,a');
        expect(names(getTablePrimaryKeyFields(result))).toBe('b,a');
        expect(result.indexes[0].fieldIds).toEqual(['b', 'a']);
    });

    it('leaves a key with an order of its own alone', () => {
        const result = moved(table(['b', 'a']));
        expect(names(result.fields)).toBe('c,b,a');
        expect(names(getTablePrimaryKeyFields(result))).toBe('b,a');
        expect(result.indexes[0].fieldIds).toEqual(['b', 'a']);
    });
});
