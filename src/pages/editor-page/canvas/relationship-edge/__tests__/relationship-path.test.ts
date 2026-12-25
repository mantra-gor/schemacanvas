import { describe, expect, it } from 'vitest';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import type { DBTable } from '@/lib/domain/db-table';
import {
    getLineEndPath,
    getLineEnds,
    getOptionalRelationshipIds,
    LINE_END_LENGTH,
} from '../relationship-path';

const relationship = (
    id: string,
    cardinalities: Pick<
        DBRelationship,
        'sourceCardinality' | 'targetCardinality'
    >
): DBRelationship => ({
    id,
    name: id,
    sourceTableId: 'customers',
    sourceFieldId: 'customers.key',
    targetTableId: 'orders',
    targetFieldId: 'orders.key',
    createdAt: 0,
    ...cardinalities,
});

const oneToOne = {
    sourceCardinality: 'one',
    targetCardinality: 'one',
} as const;
const oneToMany = {
    sourceCardinality: 'one',
    targetCardinality: 'many',
} as const;
const manyToOne = {
    sourceCardinality: 'many',
    targetCardinality: 'one',
} as const;
const manyToMany = {
    sourceCardinality: 'many',
    targetCardinality: 'many',
} as const;

const table = (id: string, isKeyNullable: boolean): DBTable => ({
    id,
    name: id,
    x: 0,
    y: 0,
    fields: [
        {
            id: `${id}.key`,
            name: 'key',
            type: { id: 'int', name: 'int' },
            primaryKey: false,
            unique: false,
            nullable: isKeyNullable,
            createdAt: 0,
        },
    ],
    indexes: [],
    color: 'var(--color-tag-1)',
    isView: false,
    createdAt: 0,
});

describe('getOptionalRelationshipIds', () => {
    const relationships = [
        relationship('one to many', oneToMany),
        relationship('many to one', manyToOne),
    ];

    it('looks at the column on the many side', () => {
        expect(
            getOptionalRelationshipIds(relationships, [
                table('customers', false),
                table('orders', true),
            ])
        ).toEqual(['one to many']);
        expect(
            getOptionalRelationshipIds(relationships, [
                table('customers', true),
                table('orders', false),
            ])
        ).toEqual(['many to one']);
    });

    it('copes with a table that is missing', () => {
        expect(getOptionalRelationshipIds(relationships, [])).toEqual([]);
    });
});

describe('getLineEnds', () => {
    it('shows the cardinalities', () => {
        expect(getLineEnds(oneToMany, false)).toEqual({
            source: 'one',
            target: 'many',
        });
        expect(getLineEnds(manyToMany, false)).toEqual({
            source: 'many',
            target: 'many',
        });
    });

    it('allows for no row at the end that the key refers to', () => {
        expect(getLineEnds(oneToMany, true)).toEqual({
            source: 'zero-or-one',
            target: 'many',
        });
        expect(getLineEnds(manyToOne, true)).toEqual({
            source: 'many',
            target: 'zero-or-one',
        });
        expect(getLineEnds(oneToOne, true)).toEqual({
            source: 'zero-or-one',
            target: 'one',
        });
    });

    it('has no such end if both sides are many', () => {
        expect(getLineEnds(manyToMany, true)).toEqual({
            source: 'many',
            target: 'many',
        });
    });
});

describe('getLineEndPath', () => {
    /** The x values of absolute commands, in the order of the path. */
    const xOf = (path: string) =>
        [...path.matchAll(/[ML](-?[\d.]+)/g)].map(([, x]) => Number(x));

    it('begins a crow’s foot at the table and closes it away from it', () => {
        const right = getLineEndPath('many', { x: 100, y: 50, side: 'right' });
        expect(xOf(right)).toEqual([100, 113, 100, 113]);
        const left = getLineEndPath('many', { x: 100, y: 50, side: 'left' });
        expect(xOf(left)).toEqual([100, 87, 100, 87]);
    });

    it('draws a bar across the line for one row', () => {
        expect(getLineEndPath('one', { x: 100, y: 50, side: 'right' })).toBe(
            'M108,44V56'
        );
        expect(getLineEndPath('one', { x: 100, y: 50, side: 'left' })).toBe(
            'M92,44V56'
        );
    });

    it('adds a circle behind the bar if there can be no row', () => {
        const at = { x: 100, y: 50, side: 'right' } as const;
        const path = getLineEndPath('zero-or-one', at);
        expect(path.startsWith(getLineEndPath('one', at))).toBe(true);
        const [, circleStart] = xOf(path);
        expect(circleStart).toBeGreaterThan(108);
        expect(circleStart + 8).toBe(100 + LINE_END_LENGTH);
    });
});
