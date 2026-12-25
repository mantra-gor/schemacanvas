import { describe, expect, it } from 'vitest';
import {
    DBCustomTypeKind,
    renameCustomType,
    type DBCustomType,
} from '../db-custom-type';
import type { DBTable } from '../db-table';

const table = (id: string, schema: string, types: string[]): DBTable => ({
    id,
    name: id,
    schema,
    x: 0,
    y: 0,
    color: '#fff',
    isView: false,
    createdAt: 0,
    indexes: [],
    fields: types.map((type, i) => ({
        id: `${id}_${i}`,
        name: `c${i}`,
        type: { id: type, name: type },
        primaryKey: false,
        unique: false,
        nullable: true,
        createdAt: 0,
    })),
});

const type = (id: string, schema: string, name: string): DBCustomType => ({
    id,
    schema,
    name,
    kind: DBCustomTypeKind.enum,
    values: ['a'],
});

const typesOf = (tables: DBTable[]) =>
    tables.map((t) => t.fields.map((field) => field.type.name).join());

describe('renameCustomType', () => {
    it('renames the columns and composite types that use it', () => {
        const address: DBCustomType = {
            ...type('address', 'public', 'address'),
            kind: DBCustomTypeKind.composite,
            fields: [
                { field: 'kind', type: 'mood' },
                { field: 'zip', type: 'text' },
            ],
        };
        const before = {
            tables: [
                table('users', 'public', ['mood', 'int', 'mood']),
                table('logs', 'public', ['int']),
            ],
            customTypes: [type('mood', 'public', 'mood'), address],
        };
        const after = renameCustomType(before, 'mood', 'feeling');
        expect(typesOf(after.tables)).toEqual(['feeling,int,feeling', 'int']);
        expect(after.tables[0].fields[0].type.id).toBe('feeling');
        expect(after.customTypes[0].name).toBe('feeling');
        expect(after.customTypes[1].fields).toEqual([
            { field: 'kind', type: 'feeling' },
            { field: 'zip', type: 'text' },
        ]);
        // What does not use the type stays the same object
        expect(after.tables[1]).toBe(before.tables[1]);
    });

    it('leaves a type of the same name in another schema alone', () => {
        const before = {
            tables: [
                table('a', 'public', ['mood']),
                table('b', 'sales', ['mood']),
                table('c', 'other', ['mood']),
            ],
            customTypes: [
                type('one', 'public', 'mood'),
                type('two', 'sales', 'mood'),
            ],
        };
        const after = renameCustomType(before, 'two', 'feeling');
        expect(typesOf(after.tables)).toEqual(['mood', 'feeling', 'mood']);
        expect(after.customTypes.map(({ name }) => name)).toEqual([
            'mood',
            'feeling',
        ]);
    });

    it('does nothing without a change', () => {
        const before = {
            tables: [table('a', 'public', ['mood'])],
            customTypes: [type('one', 'public', 'mood')],
        };
        expect(renameCustomType(before, 'one', 'mood')).toBe(before);
        expect(renameCustomType(before, 'gone', 'x')).toBe(before);
    });
});
