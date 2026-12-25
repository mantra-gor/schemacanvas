import { z } from 'zod';
import { generateId } from '../utils';
import { DatabaseType } from './database-type';
import type { DBTable } from './db-table';
import type { DBField } from './db-field';

export const INDEX_TYPES = [
    'btree',
    'hash',
    'gist',
    'gin',
    'spgist',
    'brin',
    // sql server
    'nonclustered',
    'clustered',
    'xml',
    'fulltext',
    'spatial',
    'hash',
    'index',
] as const;
export type IndexType = (typeof INDEX_TYPES)[number];

export interface DBIndex {
    id: string;
    name: string;
    unique: boolean;
    fieldIds: string[];
    createdAt: number;
    type?: IndexType | null;
    isPrimaryKey?: boolean | null;
    comments?: string | null;
}

export const dbIndexSchema: z.ZodType<DBIndex> = z.object({
    id: z.string(),
    name: z.string(),
    unique: z.boolean(),
    fieldIds: z.array(z.string()),
    createdAt: z.number(),
    type: z.enum(INDEX_TYPES).optional(),
    isPrimaryKey: z.boolean().or(z.null()).optional(),
    comments: z.string().or(z.null()).optional(),
});

export const databaseIndexTypes: Record<DatabaseType, IndexType[] | undefined> =
    {
        [DatabaseType.POSTGRESQL]: ['btree', 'hash', 'gin', 'gist', 'brin'],
        [DatabaseType.COCKROACHDB]: ['btree', 'hash', 'gin'],
        [DatabaseType.MYSQL]: ['btree', 'fulltext', 'spatial'],
        [DatabaseType.MARIADB]: ['btree', 'fulltext', 'spatial'],
        [DatabaseType.SQL_SERVER]: undefined,
        [DatabaseType.SQLITE]: undefined,
        [DatabaseType.CLICKHOUSE]: undefined,
        [DatabaseType.ORACLE]: undefined,
        [DatabaseType.SNOWFLAKE]: undefined,
        [DatabaseType.BIGQUERY]: undefined,
        [DatabaseType.GENERIC]: undefined,
    };

export const defaultIndexTypeForDatabase: Record<
    DatabaseType,
    IndexType | undefined
> = {
    [DatabaseType.POSTGRESQL]: 'btree',
    [DatabaseType.COCKROACHDB]: 'btree',
    [DatabaseType.MYSQL]: undefined,
    [DatabaseType.MARIADB]: undefined,
    [DatabaseType.SQL_SERVER]: undefined,
    [DatabaseType.SQLITE]: undefined,
    [DatabaseType.CLICKHOUSE]: undefined,
    [DatabaseType.ORACLE]: undefined,
    [DatabaseType.SNOWFLAKE]: undefined,
    [DatabaseType.BIGQUERY]: undefined,
    [DatabaseType.GENERIC]: undefined,
};

// Data types that support GIN indexes in PostgreSQL/CockroachDB
const GIN_SUPPORTED_TYPES = ['jsonb', 'json', 'tsvector', 'hstore'] as const;

export const supportsGinIndex = (field: DBField): boolean => {
    if (field.isArray) return true;
    const typeLower = field.type.id.toLowerCase();
    return GIN_SUPPORTED_TYPES.includes(
        typeLower as (typeof GIN_SUPPORTED_TYPES)[number]
    );
};

export const canFieldsUseGinIndex = (fields: DBField[]): boolean => {
    return fields.length > 0 && fields.every(supportsGinIndex);
};

export interface IndexTypeConfig {
    label: string;
    value: IndexType;
    disabledTooltip?: string;
}

export const INDEX_TYPE_CONFIGS: IndexTypeConfig[] = [
    { label: 'B-tree (default)', value: 'btree' },
    { label: 'Hash', value: 'hash' },
    {
        label: 'GIN',
        value: 'gin',
        disabledTooltip:
            'GIN indexes require array, jsonb, json, tsvector, or hstore types',
    },
    { label: 'GiST', value: 'gist' },
    { label: 'BRIN', value: 'brin' },
    { label: 'Full-text', value: 'fulltext' },
    { label: 'Spatial', value: 'spatial' },
];

/**
 * The columns of the primary key in the order of the key. That is the order
 * of the table, unless the key was imported or written with one of its own.
 */
export const getTablePrimaryKeyFields = (
    table: Pick<DBTable, 'fields' | 'indexes'>
): DBField[] => {
    const inTableOrder = table.fields.filter((f) => f.primaryKey);
    const keyOrder = (
        table.indexes.find((idx) => idx.isPrimaryKey)?.fieldIds ?? []
    ).flatMap((id) => inTableOrder.find((f) => f.id === id) ?? []);
    const hasOwnOrder = keyOrder.some(
        (field, i) =>
            i > 0 &&
            inTableOrder.indexOf(field) < inTableOrder.indexOf(keyOrder[i - 1])
    );
    return hasOwnOrder
        ? [...new Set([...keyOrder, ...inTableOrder])]
        : inTableOrder;
};

/** Moves columns; a primary key in the order of the table moves along */
export const reorderTableFields = (
    table: DBTable,
    fields: DBField[]
): Pick<DBTable, 'fields' | 'indexes'> => {
    const inTableOrder = table.fields.filter((f) => f.primaryKey);
    const followsTable = getTablePrimaryKeyFields(table).every(
        (field, i) => field === inTableOrder[i]
    );
    return {
        fields,
        indexes: table.indexes.map((index) =>
            index.isPrimaryKey && followsTable
                ? {
                      ...index,
                      fieldIds: fields
                          .filter((f) => f.primaryKey)
                          .map((f) => f.id),
                  }
                : index
        ),
    };
};

export const getTablePrimaryKeyIndex = ({
    table,
}: {
    table: DBTable;
}): DBIndex | null => {
    const primaryKeyFields = getTablePrimaryKeyFields(table);
    const existingPKIndex = table.indexes.find((idx) => idx.isPrimaryKey);

    if (primaryKeyFields.length === 0) {
        return null;
    }

    const pkFieldIds = primaryKeyFields.map((f) => f.id);

    if (existingPKIndex) {
        return {
            ...existingPKIndex,
            fieldIds: pkFieldIds,
        };
    } else {
        // Create new PK index for primary key(s)
        // Use empty name for auto-generated PK indexes to indicate no CONSTRAINT should be used
        const pkIndex: DBIndex = {
            id: generateId(),
            name: '',
            fieldIds: pkFieldIds,
            unique: true,
            isPrimaryKey: true,
            createdAt: Date.now(),
        };

        return pkIndex;
    }
};

export const getTableIndexesWithPrimaryKey = ({
    table,
}: {
    table: DBTable;
}): DBIndex[] => {
    const primaryKeyIndex = getTablePrimaryKeyIndex({ table });
    const indexesWithoutPKIndex = table.indexes.filter(
        (idx) => !idx.isPrimaryKey
    );
    return primaryKeyIndex
        ? [primaryKeyIndex, ...indexesWithoutPKIndex]
        : indexesWithoutPKIndex;
};
