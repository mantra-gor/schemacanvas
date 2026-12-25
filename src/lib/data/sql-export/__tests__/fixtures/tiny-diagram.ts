import type { DatabaseType } from '@/lib/domain/database-type';
import type { Diagram } from '@/lib/domain/diagram';
import type { DBField } from '@/lib/domain/db-field';
import type { DBTable } from '@/lib/domain/db-table';

export interface TinyColumn {
    name: string;
    type: string;
    default?: string;
    length?: string;
    precision?: number;
    scale?: number;
    nullable?: boolean;
    primaryKey?: boolean;
    unique?: boolean;
    increment?: boolean;
    comments?: string;
    isArray?: boolean;
}

/** One table, built from a short column list. */
export const tinyDiagram = (
    source: DatabaseType,
    columns: TinyColumn[],
    table: Partial<DBTable> = {}
): Diagram => {
    const fields: DBField[] = columns.map((column, i) => ({
        id: `f${i}`,
        name: column.name,
        type: { id: column.type.toLowerCase(), name: column.type },
        primaryKey: column.primaryKey ?? false,
        unique: column.unique ?? false,
        nullable: column.nullable ?? !column.primaryKey,
        increment: column.increment,
        createdAt: 0,
        ...(column.default !== undefined ? { default: column.default } : {}),
        ...(column.length ? { characterMaximumLength: column.length } : {}),
        ...(column.precision ? { precision: column.precision } : {}),
        ...(column.scale !== undefined ? { scale: column.scale } : {}),
        ...(column.comments ? { comments: column.comments } : {}),
        ...(column.isArray ? { isArray: true } : {}),
    }));
    return {
        id: 'tiny',
        name: 'tiny',
        databaseType: source,
        createdAt: new Date(0),
        updatedAt: new Date(0),
        tables: [
            {
                id: 't1',
                name: 't',
                x: 0,
                y: 0,
                fields,
                indexes: [],
                color: '#ccc',
                isView: false,
                createdAt: 0,
                ...table,
            },
        ],
        relationships: [],
    };
};

/** The rendered line of one column, without the trailing note. */
export const columnLine = (sql: string, quotedName: string): string => {
    const line = sql
        .split('\n')
        .find((l) => l.trimStart().startsWith(`${quotedName} `));
    return (line ?? '').trim().replace(/,?( -- .*)?$/, '');
};
