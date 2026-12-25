import { describe, expect, it } from 'vitest';
import { DatabaseType } from '@/lib/domain/database-type';
import type { DBTable } from '@/lib/domain/db-table';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import { DBCustomTypeKind } from '@/lib/domain/db-custom-type';
import type { CanvasClipboardContent } from '../clipboard';
import {
    buildClipboardEnvelope,
    getUniqueCopyName,
    parseClipboardEnvelope,
    preparePaste,
    serializeClipboardEnvelope,
} from '../clipboard';
import { convertDataType } from '../convert-data-type';

const table = (id: string, name: string, extra: Partial<DBTable> = {}) =>
    ({
        id,
        name,
        schema: 'public',
        x: 100,
        y: 200,
        color: '#fff',
        isView: false,
        createdAt: 1,
        fields: [
            {
                id: `${id}_id`,
                name: 'id',
                type: { id: 'bigserial', name: 'bigserial' },
                primaryKey: true,
                unique: true,
                nullable: false,
                createdAt: 1,
            },
            {
                id: `${id}_ref`,
                name: 'ref',
                type: { id: 'varchar', name: 'varchar' },
                characterMaximumLength: '40',
                primaryKey: false,
                unique: false,
                nullable: true,
                createdAt: 1,
            },
            {
                id: `${id}_tags`,
                name: 'tags',
                type: { id: 'text', name: 'text' },
                isArray: true,
                primaryKey: false,
                unique: false,
                nullable: true,
                createdAt: 1,
            },
            {
                id: `${id}_mood`,
                name: 'mood',
                type: { id: 'mood', name: 'mood' },
                primaryKey: false,
                unique: false,
                nullable: true,
                createdAt: 1,
            },
        ],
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
                name: `${name}_ref_idx`,
                unique: false,
                type: 'gin',
                fieldIds: [`${id}_ref`, `${id}_tags`],
                createdAt: 1,
            },
        ],
        checkConstraints: [
            { id: `${id}_check`, expression: 'id > 0', createdAt: 1 },
        ],
        ...extra,
    }) satisfies DBTable;

const relationship = (
    id: string,
    name: string,
    sourceTableId: string,
    sourceFieldId: string,
    targetTableId: string,
    targetFieldId: string
): DBRelationship => ({
    id,
    name,
    sourceTableId,
    sourceFieldId,
    targetTableId,
    targetFieldId,
    sourceCardinality: 'one',
    targetCardinality: 'many',
    createdAt: 1,
});

const content: CanvasClipboardContent = {
    tables: [
        table('users', 'users', { parentAreaId: 'area' }),
        table('orders', 'orders'),
        table('other', 'other'),
    ],
    relationships: [
        relationship(
            'r1',
            'orders_fk',
            'users',
            'users_id',
            'orders',
            'orders_id'
        ),
        relationship(
            'r2',
            'orders_fk',
            'users',
            'users_ref',
            'orders',
            'orders_ref'
        ),
        relationship(
            'r3',
            'other_fk',
            'users',
            'users_id',
            'other',
            'other_id'
        ),
    ],
    dependencies: [],
    areas: [
        {
            id: 'area',
            name: 'Sales',
            x: 0,
            y: 0,
            width: 800,
            height: 600,
            color: '#000',
        },
    ],
    notes: [
        {
            id: 'note',
            content: 'hello',
            x: 10,
            y: 10,
            width: 200,
            height: 150,
            color: '#ff0',
        },
    ],
    customTypes: [
        {
            id: 'mood',
            name: 'mood',
            kind: DBCustomTypeKind.enum,
            values: ['happy', 'sad'],
        },
    ],
};

const envelope = buildClipboardEnvelope({
    content,
    selection: {
        tableIds: ['users', 'orders'],
        areaIds: ['area'],
        noteIds: ['note'],
    },
    databaseType: DatabaseType.POSTGRESQL,
    copyId: 'copy-1',
    diagramId: 'd1',
})!;

const counter = () => {
    let i = 0;
    return () => `new${++i}`;
};

describe('canvas clipboard envelope', () => {
    it('copies relationships only when both ends are copied', () => {
        expect(envelope.tables.map((t) => t.id)).toEqual(['users', 'orders']);
        expect(envelope.relationships.map((r) => r.id)).toEqual(['r1', 'r2']);
        expect(envelope.customTypes.map((t) => t.name)).toEqual(['mood']);
    });

    it('copies the types that a composite type is made of', () => {
        const types = [
            { id: 'c', name: 'Parcel', kind: DBCustomTypeKind.composite },
            { id: 'a', name: 'address', kind: DBCustomTypeKind.composite },
            { id: 'e', name: 'country', kind: DBCustomTypeKind.enum },
            { id: 'x', name: 'unused', kind: DBCustomTypeKind.enum },
        ];
        const copied = buildClipboardEnvelope({
            content: {
                ...content,
                tables: [
                    table('t', 't', {
                        fields: [
                            {
                                id: 'f',
                                name: 'parcel',
                                type: { id: 'parcel', name: 'Parcel' },
                                primaryKey: false,
                                unique: false,
                                nullable: true,
                                createdAt: 1,
                            },
                        ],
                    }),
                ],
                customTypes: [
                    {
                        ...types[0],
                        fields: [
                            { field: 'to', type: 'address[]' },
                            { field: 'back', type: 'Parcel' },
                        ],
                    },
                    {
                        ...types[1],
                        fields: [{ field: 'land', type: 'country' }],
                    },
                    { ...types[2], values: ['NL'] },
                    { ...types[3], values: ['1'] },
                ],
            },
            selection: { tableIds: ['t'], areaIds: [], noteIds: [] },
            databaseType: DatabaseType.POSTGRESQL,
            copyId: 'x',
            diagramId: 'd1',
        });
        expect(copied?.customTypes.map((type) => type.name)).toEqual([
            'Parcel',
            'address',
            'country',
        ]);
    });

    it('returns null for an empty selection', () => {
        expect(
            buildClipboardEnvelope({
                content,
                selection: { tableIds: [], areaIds: [], noteIds: [] },
                databaseType: DatabaseType.POSTGRESQL,
                copyId: 'x',
                diagramId: 'd1',
            })
        ).toBeNull();
    });

    it('round-trips through text and rejects anything else', () => {
        const text = serializeClipboardEnvelope(envelope);
        expect(parseClipboardEnvelope(text)).toEqual(envelope);
        expect(parseClipboardEnvelope('hello')).toBeNull();
        expect(parseClipboardEnvelope('{"format":"other"}')).toBeNull();
        expect(
            parseClipboardEnvelope(
                JSON.stringify({ ...envelope, tables: [{ id: 1 }] })
            )
        ).toBeNull();
        expect(
            parseClipboardEnvelope(JSON.stringify({ ...envelope, version: 99 }))
        ).toBeNull();
        expect(parseClipboardEnvelope(text.slice(0, -2))).toBeNull();
    });
});

describe('unique copy names', () => {
    const used = (names: string[]) => (name: string) => names.includes(name);

    it('keeps free names and numbers taken ones', () => {
        expect(getUniqueCopyName('users', used([]))).toBe('users');
        expect(getUniqueCopyName('users', used(['users']))).toBe('users_copy');
        expect(getUniqueCopyName('users', used(['users', 'users_copy']))).toBe(
            'users_copy_2'
        );
        expect(
            getUniqueCopyName(
                'users_copy',
                used(['users', 'users_copy', 'users_copy_2'])
            )
        ).toBe('users_copy_3');
        expect(getUniqueCopyName('Sales', used(['Sales']), 'label')).toBe(
            'Sales copy'
        );
    });
});

describe('preparePaste', () => {
    const sameDiagram = {
        databaseType: DatabaseType.POSTGRESQL,
        tables: content.tables,
        relationships: content.relationships,
        areas: content.areas,
        notes: content.notes,
        customTypes: content.customTypes,
    };

    it('gives everything new ids and remaps references', () => {
        const result = preparePaste({
            envelope,
            target: sameDiagram,
            offset: { x: 40, y: 40 },
            generateId: counter(),
            now: 5,
        });

        const oldIds = new Set([
            ...content.tables.flatMap((t) => [
                t.id,
                ...t.fields.map((f) => f.id),
                ...t.indexes.map((i) => i.id),
                ...(t.checkConstraints ?? []).map((c) => c.id),
            ]),
            'r1',
            'r2',
            'area',
            'note',
        ]);
        const newIds = [
            ...result.tables.flatMap((t) => [
                t.id,
                ...t.fields.map((f) => f.id),
                ...t.indexes.map((i) => i.id),
                ...(t.checkConstraints ?? []).map((c) => c.id),
            ]),
            ...result.relationships.map((r) => r.id),
            ...result.areas.map((a) => a.id),
            ...result.notes.map((n) => n.id),
        ];
        expect(newIds.some((id) => oldIds.has(id))).toBe(false);
        expect(new Set(newIds).size).toBe(newIds.length);

        const [users, orders] = result.tables;
        expect(users.name).toBe('users_copy');
        expect(orders.name).toBe('orders_copy');
        expect(users.x).toBe(140);
        expect(users.y).toBe(240);
        expect(users.parentAreaId).toBe(result.areas[0].id);
        expect(result.areas[0].name).toBe('Sales copy');
        expect(result.notes[0].x).toBe(50);

        const fieldIds = new Set(users.fields.map((f) => f.id));
        expect(
            users.indexes.every((i) =>
                i.fieldIds.every((id) => fieldIds.has(id))
            )
        ).toBe(true);
        expect(users.indexes[1].name).toBe('users_ref_idx_copy');
        expect(users.indexes[1].type).toBe('gin');

        const [first, second] = result.relationships;
        expect(first.sourceTableId).toBe(users.id);
        expect(first.targetTableId).toBe(orders.id);
        expect(first.targetFieldId).toBe(orders.fields[0].id);
        // One composite key stays one composite key, under a new name.
        expect(first.name).toBe('orders_fk_copy');
        expect(second.name).toBe('orders_fk_copy');

        expect(result.customTypes).toEqual([]);
        expect(result.typeConversions).toEqual([]);
        expect(result.nodeIds).toHaveLength(4);
    });

    it('keeps an index type the editor does not offer, in the same database', () => {
        const source = table('t', 't', {
            indexes: [
                {
                    id: 'i',
                    name: 'cx',
                    unique: false,
                    fieldIds: ['t_id'],
                    createdAt: 1,
                    type: 'clustered',
                },
            ],
        });
        const paste = (databaseType: DatabaseType) =>
            preparePaste({
                envelope: {
                    ...envelope,
                    databaseType: DatabaseType.SQL_SERVER,
                    tables: [source],
                },
                target: {
                    databaseType,
                    tables: [],
                    relationships: [],
                    areas: [],
                    notes: [],
                    customTypes: [],
                },
                offset: { x: 0, y: 0 },
                generateId: counter(),
            }).tables[0].indexes[0].type;
        expect(paste(DatabaseType.SQL_SERVER)).toBe('clustered');
        expect(paste(DatabaseType.POSTGRESQL)).toBeUndefined();
    });

    it('keeps names when pasting into another diagram', () => {
        const result = preparePaste({
            envelope,
            target: {
                databaseType: DatabaseType.POSTGRESQL,
                tables: [],
                relationships: [],
                areas: [],
                notes: [],
                customTypes: [],
            },
            offset: { x: 0, y: 0 },
            generateId: counter(),
        });
        expect(result.tables.map((t) => t.name)).toEqual(['users', 'orders']);
        expect(result.relationships[0].name).toBe('orders_fk');
        expect(result.customTypes.map((t) => t.name)).toEqual(['mood']);
        expect(result.customTypes[0].id).not.toBe('mood');
    });

    it('converts types for another database', () => {
        const result = preparePaste({
            envelope,
            target: {
                databaseType: DatabaseType.MYSQL,
                tables: [],
                relationships: [],
                areas: [],
                notes: [],
                customTypes: [],
            },
            offset: { x: 0, y: 0 },
            generateId: counter(),
        });
        const [users] = result.tables;
        const byName = Object.fromEntries(users.fields.map((f) => [f.name, f]));
        expect(byName.id.type.id).toBe('bigint');
        expect(byName.id.increment).toBe(true);
        expect(byName.ref.type.id).toBe('varchar');
        expect(byName.ref.characterMaximumLength).toBe('40');
        expect(byName.tags.type.id).toBe('json');
        expect(byName.tags.isArray).toBe(false);
        expect(byName.mood.type.id).toBe('varchar');
        expect(users.schema).toBeNull();
        // MySQL has no GIN indexes.
        expect(users.indexes[1].type).toBeUndefined();
        expect(result.customTypes).toEqual([]);
        expect(result.typeConversions).toEqual(
            expect.arrayContaining(['bigserial → bigint', 'mood → varchar'])
        );
    });
});

describe('convertDataType', () => {
    it.each([
        [
            'uuid',
            DatabaseType.POSTGRESQL,
            DatabaseType.SQL_SERVER,
            'uniqueidentifier',
        ],
        ['jsonb', DatabaseType.POSTGRESQL, DatabaseType.SNOWFLAKE, 'variant'],
        [
            'timestamptz',
            DatabaseType.POSTGRESQL,
            DatabaseType.ORACLE,
            'timestamp_with_time_zone',
        ],
        ['bit', DatabaseType.SQL_SERVER, DatabaseType.POSTGRESQL, 'boolean'],
        ['int8', DatabaseType.CLICKHOUSE, DatabaseType.POSTGRESQL, 'smallint'],
        ['int8', DatabaseType.POSTGRESQL, DatabaseType.BIGQUERY, 'int64'],
        ['text', DatabaseType.MYSQL, DatabaseType.BIGQUERY, 'string'],
        ['datetime', DatabaseType.MYSQL, DatabaseType.POSTGRESQL, 'timestamp'],
        ['varchar', DatabaseType.POSTGRESQL, DatabaseType.ORACLE, 'varchar2'],
        ['geography', DatabaseType.BIGQUERY, DatabaseType.SQLITE, 'varchar'],
    ])('%s from %s to %s is %s', (id, source, target, expected) => {
        expect(convertDataType({ id, name: id }, source, target).type.id).toBe(
            expected
        );
    });

    it('keeps the type for the same database', () => {
        const type = { id: 'whatever', name: 'whatever' };
        expect(
            convertDataType(type, DatabaseType.MYSQL, DatabaseType.MYSQL).type
        ).toBe(type);
    });
});
