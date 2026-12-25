import { describe, expect, it } from 'vitest';
import type { DBField } from '@/lib/domain/db-field';
import { getFieldVersion } from '../use-field-diff';

const field: DBField = {
    id: 'price',
    name: 'price',
    type: { id: 'numeric', name: 'numeric' },
    primaryKey: false,
    unique: false,
    nullable: false,
    precision: 10,
    scale: 2,
    createdAt: 0,
};

describe('getFieldVersion', () => {
    it('takes the old or the new value of what has changed', () => {
        const changes = {
            name: { old: 'price', new: 'amount' },
            nullable: { old: false, new: true },
        };
        expect(getFieldVersion(field, changes, 'old')).toEqual(field);
        expect(getFieldVersion(field, changes, 'new')).toEqual({
            ...field,
            name: 'amount',
            nullable: true,
        });
    });

    it('does not keep an old value that the new version drops', () => {
        const changes = {
            precision: { old: 10, new: null },
            scale: { old: 2, new: null },
        };
        expect(getFieldVersion(field, changes, 'new')).toMatchObject({
            precision: null,
            scale: null,
        });
    });

    it('leaves alone what has not changed', () => {
        expect(getFieldVersion(field, { name: null }, 'new')).toEqual(field);
    });
});
