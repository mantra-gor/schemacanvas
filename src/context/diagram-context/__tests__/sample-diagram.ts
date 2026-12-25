import { DatabaseType } from '@/lib/domain/database-type';
import { DBCustomTypeKind } from '@/lib/domain/db-custom-type';
import type { DBField } from '@/lib/domain/db-field';
import type { DBTable } from '@/lib/domain/db-table';
import type { Diagram } from '@/lib/domain/diagram';

const field = (id: string, primaryKey = false): DBField => ({
    id,
    name: id,
    type: { id: 'bigint', name: 'bigint' },
    primaryKey,
    unique: primaryKey,
    nullable: !primaryKey,
    createdAt: 1,
});

export const sampleTable = (
    id: string,
    attributes: Partial<DBTable> = {}
): DBTable => ({
    id,
    name: id,
    schema: 'public',
    x: 10,
    y: 20,
    color: '#ff0000',
    isView: false,
    createdAt: 1,
    fields: [field(`${id}_id`, true), field(`${id}_ref`)],
    indexes: [
        {
            id: `${id}_pk`,
            name: '',
            unique: true,
            isPrimaryKey: true,
            fieldIds: [`${id}_id`],
            createdAt: 1,
        },
        {
            id: `${id}_idx`,
            name: `${id}_idx`,
            unique: false,
            fieldIds: [`${id}_ref`],
            createdAt: 1,
        },
    ],
    checkConstraints: [
        { id: `${id}_check`, expression: `${id}_id > 0`, createdAt: 1 },
    ],
    ...attributes,
});

export const createSampleDiagram = (
    attributes: Partial<Diagram> = {}
): Diagram => ({
    id: 'diagram',
    name: 'Shop',
    databaseType: DatabaseType.POSTGRESQL,
    createdAt: new Date(1),
    updatedAt: new Date(1),
    tables: [
        sampleTable('users', { parentAreaId: 'area' }),
        sampleTable('orders'),
        sampleTable('logs', { x: 500 }),
    ],
    relationships: [
        {
            id: 'rel',
            name: 'orders_user_fk',
            sourceTableId: 'orders',
            sourceFieldId: 'orders_ref',
            targetTableId: 'users',
            targetFieldId: 'users_id',
            sourceCardinality: 'many',
            targetCardinality: 'one',
            onDelete: 'cascade',
            onUpdate: 'restrict',
            createdAt: 1,
        },
    ],
    dependencies: [
        {
            id: 'dep',
            tableId: 'users',
            dependentTableId: 'logs',
            createdAt: 1,
        },
    ],
    areas: [
        {
            id: 'area',
            name: 'Area 1',
            x: 0,
            y: 0,
            width: 300,
            height: 200,
            color: '#00ff00',
        },
    ],
    notes: [
        {
            id: 'note',
            content: 'hello',
            x: 1,
            y: 2,
            width: 200,
            height: 150,
            color: 'var(--color-tag-2)',
        },
    ],
    customTypes: [
        {
            id: 'type',
            name: 'status',
            kind: DBCustomTypeKind.enum,
            values: ['new', 'paid'],
        },
    ],
    ...attributes,
});
