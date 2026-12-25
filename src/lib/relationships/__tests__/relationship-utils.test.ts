import { describe, expect, it } from 'vitest';
import { DatabaseType } from '@/lib/domain/database-type';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import {
    getCardinalityUpdate,
    getDefaultRelationshipName,
    getForeignKeyMembers,
    getRelationshipProblem,
    getSwitchTablesUpdate,
    supportsReferentialActions,
} from '../relationship-utils';

const relationship = (
    attributes: Partial<DBRelationship> = {}
): DBRelationship => ({
    id: 'r1',
    name: 'orders_fk',
    sourceSchema: 'a',
    sourceTableId: 'users',
    sourceFieldId: 'users.id',
    targetSchema: 'b',
    targetTableId: 'orders',
    targetFieldId: 'orders.user_id',
    sourceCardinality: 'one',
    targetCardinality: 'many',
    createdAt: 1,
    ...attributes,
});

const swappedEndpoints = {
    sourceSchema: 'b',
    sourceTableId: 'orders',
    sourceFieldId: 'orders.user_id',
    targetSchema: 'a',
    targetTableId: 'users',
    targetFieldId: 'users.id',
};

describe('getForeignKeyMembers', () => {
    const first = relationship();
    const second = relationship({ id: 'r2', targetFieldId: 'orders.tenant' });

    it('groups rows sharing a name between the same tables', () => {
        const unrelated = [
            relationship({ id: 'r3', name: 'other_fk' }),
            relationship({ id: 'r4', targetTableId: 'invoices' }),
            relationship({ id: 'r5', sourceTableId: 'tenants' }),
        ];

        expect(
            getForeignKeyMembers(first, [first, ...unrelated, second])
        ).toEqual([first, second]);
    });

    it('never groups unnamed relationships', () => {
        const unnamed = relationship({ name: ' ' });

        expect(
            getForeignKeyMembers(unnamed, [
                unnamed,
                relationship({ id: 'r2', name: ' ' }),
            ])
        ).toEqual([unnamed]);
    });
});

describe('getCardinalityUpdate', () => {
    it('keeps the foreign key on its table when many-to-one becomes one-to-one', () => {
        const update = getCardinalityUpdate(
            relationship({
                sourceCardinality: 'many',
                targetCardinality: 'one',
            }),
            'one_to_one'
        );

        expect(update).toEqual({
            ...swappedEndpoints,
            sourceCardinality: 'one',
            targetCardinality: 'one',
        });
    });

    it('only changes cardinalities otherwise', () => {
        expect(getCardinalityUpdate(relationship(), 'many_to_many')).toEqual({
            sourceCardinality: 'many',
            targetCardinality: 'many',
        });
    });
});

describe('getSwitchTablesUpdate', () => {
    it('swaps the endpoints when the target holds the key', () => {
        expect(getSwitchTablesUpdate(relationship())).toEqual(swappedEndpoints);
    });

    it('moves the many side to the target when the source holds the key', () => {
        expect(
            getSwitchTablesUpdate(
                relationship({
                    sourceCardinality: 'many',
                    targetCardinality: 'one',
                })
            )
        ).toEqual({ sourceCardinality: 'one', targetCardinality: 'many' });
    });
});

describe('supportsReferentialActions', () => {
    it.each([
        [DatabaseType.POSTGRESQL, 'one', true],
        [DatabaseType.POSTGRESQL, 'many', false],
        [DatabaseType.CLICKHOUSE, 'one', false],
    ] as const)('%s with a %s source: %s', (databaseType, source, expected) => {
        expect(
            supportsReferentialActions(
                { sourceCardinality: source, targetCardinality: 'many' },
                databaseType
            )
        ).toBe(expected);
    });
});

describe('getDefaultRelationshipName', () => {
    it('numbers names that are already used', () => {
        const name = (names: string[]) =>
            getDefaultRelationshipName({
                foreignTableName: 'orders',
                foreignFieldName: 'user_id',
                relationships: names.map((name) => ({ name })),
            });

        expect(name([])).toBe('orders_user_id_fk');
        expect(name(['orders_user_id_fk', 'orders_user_id_fk_2'])).toBe(
            'orders_user_id_fk_3'
        );
    });
});

describe('getRelationshipProblem', () => {
    const endpoint = (tableId: string, fieldId: string, type = 'uuid') => ({
        tableId,
        field: { id: fieldId, type: { id: type, name: type } },
    });
    const users = endpoint('users', 'users.id');

    it.each([
        ['same types', users, endpoint('posts', 'author'), null],
        ['itself', users, users, 'same_field'],
        [
            'an existing pair',
            users,
            endpoint('orders', 'orders.user_id'),
            'already_exists',
        ],
        [
            'an existing pair reversed',
            endpoint('orders', 'orders.user_id'),
            users,
            'already_exists',
        ],
        [
            'other types',
            users,
            endpoint('posts', 'author', 'boolean'),
            'incompatible_types',
        ],
    ])('%s', (_case, source, target, expected) => {
        expect(
            getRelationshipProblem({
                source,
                target,
                relationships: [relationship()],
                databaseType: DatabaseType.POSTGRESQL,
            })
        ).toBe(expected);
    });
});
