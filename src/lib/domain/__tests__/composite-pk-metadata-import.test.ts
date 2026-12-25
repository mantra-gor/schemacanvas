import { describe, it, expect } from 'vitest';
import { loadFromDatabaseMetadata } from '@/lib/data/import-metadata/import';
import { loadDatabaseMetadata } from '@/lib/data/import-metadata/metadata-types/database-metadata';
import { DatabaseType } from '../database-type';

const table = { schema: 'landlord', table: 'users_master_table' };
const keyColumns = ['master_user_id', 'tenant_id', 'tenant_user_id'];

const indexRows = (name: string, columns: string[]) =>
    columns.map((column, index) => ({
        ...table,
        name,
        column,
        index_type: 'btree',
        cardinality: 0,
        size: 8192,
        unique: true,
        column_position: index + 1,
        direction: 'asc',
    }));

const uniqueIndex = indexRows('users_master_table_index_1', [
    'tenant_id',
    'tenant_user_id',
]);

const metadata = {
    database_name: 'test_db',
    version: '',
    fk_info: [],
    columns: [
        ...keyColumns.map((name) => ({ name, type: 'bigint' })),
        { name: 'enabled', type: 'boolean' },
    ].map(({ name, type }, index) => ({
        ...table,
        name,
        ordinal_position: index + 1,
        type,
        character_maximum_length: null,
        precision: null,
        nullable: !keyColumns.includes(name),
        default: '',
        collation: '',
        comment: '',
    })),
    tables: [
        {
            ...table,
            rows: 0,
            type: 'BASE TABLE',
            engine: '',
            collation: '',
            comment: '',
        },
    ],
    views: [],
    custom_types: [],
};

/** Results of older queries name the key only through its index */
const olderResult = {
    ...metadata,
    pk_info: keyColumns.map((column) => ({
        ...table,
        column,
        pk_def: `PRIMARY KEY (${keyColumns.join(', ')})`,
    })),
    indexes: [...indexRows('pk_users_master', keyColumns), ...uniqueIndex],
};

const presentResult = {
    ...metadata,
    pk_info: keyColumns.map((column, index) => ({
        ...table,
        column,
        name: 'pk_users_master',
        position: index + 1,
    })),
    indexes: uniqueIndex,
};

describe('Composite Primary Key Name from Metadata Import', () => {
    it.each([
        ['an older query', olderResult],
        ['the present query', presentResult],
    ])('keeps the name and the columns of the key of %s', async (_, result) => {
        const warnings: string[] = [];
        const diagram = await loadFromDatabaseMetadata({
            databaseType: DatabaseType.POSTGRESQL,
            databaseMetadata: loadDatabaseMetadata(JSON.stringify(result)),
            warnings,
        });

        expect(warnings).toEqual([]);
        expect(diagram.tables).toHaveLength(1);
        const { fields, indexes } = diagram.tables![0];
        const columnsOf = (fieldIds: string[]) =>
            fieldIds.map((id) => fields.find((f) => f.id === id)?.name);

        expect(fields.filter((f) => f.primaryKey).map((f) => f.name)).toEqual(
            keyColumns
        );
        // The index of the key is the key itself, not one more unique index
        expect(indexes).toHaveLength(2);
        const key = indexes.find((index) => index.isPrimaryKey);
        expect(key?.name).toBe('pk_users_master');
        expect(columnsOf(key!.fieldIds)).toEqual(keyColumns);

        const unique = indexes.find((index) => !index.isPrimaryKey);
        expect(unique?.name).toBe('users_master_table_index_1');
        expect(unique?.unique).toBe(true);
        expect(columnsOf(unique!.fieldIds)).toEqual([
            'tenant_id',
            'tenant_user_id',
        ]);
    });
});
