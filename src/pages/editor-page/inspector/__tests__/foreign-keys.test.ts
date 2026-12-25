import { describe, expect, it } from 'vitest';
import { createSampleDiagram } from '@/context/diagram-context/__tests__/sample-diagram';
import type { Cardinality } from '@/lib/domain/db-relationship';
import { getForeignKeySide, getForeignKeysOfTable } from '../foreign-keys';

// orders.orders_ref (source) -> users.users_id (target)
const [relationship] = createSampleDiagram().relationships!;
const withCardinalities = (
    sourceCardinality: Cardinality,
    targetCardinality: Cardinality
) => ({ ...relationship, sourceCardinality, targetCardinality });

describe('foreign keys', () => {
    it('are on the many side, and with one to one on the target', () => {
        expect(getForeignKeySide(withCardinalities('many', 'one'))).toBe(
            'source'
        );
        expect(getForeignKeySide(withCardinalities('one', 'many'))).toBe(
            'target'
        );
        expect(getForeignKeySide(withCardinalities('one', 'one'))).toBe(
            'target'
        );
    });

    it('do not exist in a many-to-many relationship', () => {
        const manyToMany = withCardinalities('many', 'many');
        expect(getForeignKeySide(manyToMany)).toBeUndefined();
        expect(getForeignKeysOfTable('orders', [manyToMany]).size).toBe(0);
    });

    it('are listed for the table that has them', () => {
        const ofOrders = getForeignKeysOfTable('orders', [relationship]);
        expect([...ofOrders]).toEqual([['orders_ref', relationship]]);
        expect(getForeignKeysOfTable('users', [relationship]).size).toBe(0);
    });
});
