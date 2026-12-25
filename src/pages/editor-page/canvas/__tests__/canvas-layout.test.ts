import { describe, expect, it } from 'vitest';
import { bestTime } from '@/test/best-time';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import type { DBDependency } from '@/lib/domain/db-dependency';
import type { DBField } from '@/lib/domain/db-field';
import type { DBTable } from '@/lib/domain/db-table';
import { TABLE_MINIMIZED_FIELDS } from '@/lib/domain/db-table';
import {
    chooseEdgeSides,
    computeEdgeLayout,
    countRelationships,
    getCollapsedVisibleFields,
    getForeignKeyGroupKey,
} from '../canvas-layout';
import { findOverlappingTables } from '../canvas-utils';

const rel = (
    id: string,
    overrides: Partial<DBRelationship> = {}
): DBRelationship => ({
    id,
    name: `fk_${id}`,
    sourceTableId: 'users',
    targetTableId: 'orders',
    sourceFieldId: 'users_id',
    targetFieldId: `orders_${id}`,
    sourceCardinality: 'one',
    targetCardinality: 'many',
    createdAt: 0,
    ...overrides,
});

const field = (id: string, primaryKey = false): DBField => ({
    id,
    name: id,
    type: { id: 'int', name: 'int' },
    primaryKey,
    unique: primaryKey,
    nullable: !primaryKey,
    createdAt: 0,
});

const table = (
    id: string,
    x: number,
    y: number,
    fieldCount = 2,
    overrides: Partial<DBTable> = {}
): DBTable => ({
    id,
    name: id,
    x,
    y,
    fields: Array.from({ length: fieldCount }, (_, i) => field(`${id}_${i}`)),
    indexes: [],
    color: '#8eb7ff',
    isView: false,
    createdAt: 0,
    ...overrides,
});

describe('computeEdgeLayout', () => {
    it('numbers the target handles of one column in order', () => {
        const layout = computeEdgeLayout(
            [
                rel('a', { targetFieldId: 'orders_x' }),
                rel('b', { targetFieldId: 'orders_x', name: 'other' }),
            ],
            []
        );
        expect(layout.targetHandleIndex.get('a')).toBe(0);
        expect(layout.targetHandleIndex.get('b')).toBe(1);
        expect(layout.countsByTable.get('orders')?.target).toEqual({
            orders_x: 2,
        });
        expect(layout.countsByTable.get('users')?.source).toEqual({
            users_id: 2,
        });
    });

    it('gives the columns of a composite key one shared lane', () => {
        const layout = computeEdgeLayout(
            [
                rel('a', { name: 'fk_pair' }),
                rel('b', { name: 'fk_pair', sourceFieldId: 'users_tenant' }),
                rel('c', { name: 'fk_other' }),
            ],
            []
        );
        expect(layout.pairIndex.get('a')).toBe(0);
        expect(layout.pairIndex.get('b')).toBe(0);
        expect(layout.pairIndex.get('c')).toBe(1);
        expect(layout.groupKeyById.get('a')).toBe(layout.groupKeyById.get('b'));
    });

    it('marks the many side (or the one-to-one target) as the foreign key', () => {
        const layout = computeEdgeLayout(
            [
                rel('a'),
                rel('b', {
                    sourceCardinality: 'many',
                    targetCardinality: 'one',
                    sourceFieldId: 'users_fk',
                }),
                rel('c', {
                    sourceCardinality: 'one',
                    targetCardinality: 'one',
                    targetFieldId: 'orders_c',
                }),
            ],
            []
        );
        expect(layout.foreignKeyFieldsByTable.get('orders')).toEqual([
            'orders_a',
            'orders_c',
        ]);
        expect(layout.foreignKeyFieldsByTable.get('users')).toEqual([
            'users_fk',
        ]);
    });

    it('counts self references on one table', () => {
        const layout = computeEdgeLayout(
            [
                rel('self', {
                    sourceTableId: 'employees',
                    targetTableId: 'employees',
                    sourceFieldId: 'employees_id',
                    targetFieldId: 'employees_manager_id',
                }),
            ],
            []
        );
        expect(layout.countsByTable.get('employees')).toEqual({
            source: { employees_id: 1 },
            target: { employees_manager_id: 1 },
            dependencyTargets: 0,
        });
    });

    it('numbers dependency handles per table', () => {
        const dependency = (id: string): DBDependency => ({
            id,
            tableId: 'orders',
            dependentTableId: 'order_view',
            createdAt: 0,
        });
        const layout = computeEdgeLayout(
            [],
            [dependency('d1'), dependency('d2')]
        );
        expect(layout.dependencyHandleIndex.get('d1')).toBe(0);
        expect(layout.dependencyHandleIndex.get('d2')).toBe(1);
        expect(layout.countsByTable.get('orders')?.dependencyTargets).toBe(2);
        expect(layout.pairIndex.get('d2')).toBe(1);
    });

    it('lays out 400 relationships quickly', () => {
        const relationships = Array.from({ length: 400 }, (_, i) =>
            rel(`r${i}`, {
                sourceTableId: `t${i % 300}`,
                targetTableId: `t${(i * 7) % 300}`,
            })
        );
        const time = bestTime(() => computeEdgeLayout(relationships, []));
        expect(time).toBeLessThan(50);
    });
});

describe('getForeignKeyGroupKey', () => {
    it('uses the id when the relationship has no name', () => {
        expect(getForeignKeyGroupKey(rel('x', { name: '  ' }))).toBe('x');
        expect(getForeignKeyGroupKey(rel('x', { name: ' fk ' }))).toBe(
            'fk|users|orders'
        );
    });
});

describe('chooseEdgeSides', () => {
    const left = { start: 0, end: 200 };
    const right = { start: 400, end: 600 };

    it('connects facing sides of tables next to each other', () => {
        expect(chooseEdgeSides(left, right)).toEqual({
            source: 'end',
            target: 'start',
        });
        expect(chooseEdgeSides(right, left)).toEqual({
            source: 'start',
            target: 'end',
        });
    });

    it('connects tables on top of each other on one side', () => {
        expect(chooseEdgeSides(left, { start: 10, end: 300 })).toEqual({
            source: 'start',
            target: 'start',
        });
        expect(chooseEdgeSides(left, { start: 50, end: 210 })).toEqual({
            source: 'end',
            target: 'end',
        });
    });

    it('loops a self reference on the right', () => {
        expect(chooseEdgeSides(left, left)).toEqual({
            source: 'end',
            target: 'end',
        });
    });
});

describe('countRelationships', () => {
    it('counts the columns of one foreign key once', () => {
        expect(
            countRelationships([
                rel('a'),
                rel('b', { name: 'fk_two_columns' }),
                rel('c', { name: 'fk_two_columns' }),
                rel('d', { name: 'fk_two_columns', targetTableId: 'invoices' }),
            ])
        ).toBe(3);
    });
});

describe('getCollapsedVisibleFields', () => {
    it('shows every field of a short table', () => {
        const fields = [field('a'), field('b')];
        expect(getCollapsedVisibleFields(fields, new Set())).toBe(fields);
    });

    it('keeps keys and related columns visible when collapsed', () => {
        const fields = Array.from({ length: 20 }, (_, i) =>
            field(`f${i}`, i === 15)
        );
        const visible = getCollapsedVisibleFields(fields, new Set(['f18']));
        expect(visible).toHaveLength(TABLE_MINIMIZED_FIELDS);
        const ids = visible.map((f) => f.id);
        expect(ids).toContain('f15');
        expect(ids).toContain('f18');
        // The original order is kept.
        expect(ids).toEqual(
            fields.map((f) => f.id).filter((id) => ids.includes(id))
        );
    });
});

describe('findOverlappingTables', () => {
    it('finds overlapping pairs only', () => {
        const { graph } = findOverlappingTables({
            tables: [
                table('a', 0, 0),
                table('b', 100, 50),
                table('c', 2000, 0),
            ],
        });
        expect(graph.get('a')).toEqual(['b']);
        expect(graph.get('b')).toEqual(['a']);
        expect(graph.has('c')).toBe(false);
    });

    it('handles 300 tables in a grid quickly and without false overlaps', () => {
        const tables = Array.from({ length: 300 }, (_, i) =>
            table(`t${i}`, (i % 20) * 400, Math.floor(i / 20) * 600, 10)
        );
        const time = bestTime(() => findOverlappingTables({ tables }));
        expect(time).toBeLessThan(100);
        expect(findOverlappingTables({ tables }).graph.size).toBe(0);
    });
});
