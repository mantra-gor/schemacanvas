import type { DBCustomType, DBField, DBTable } from '@/lib/domain';

/** Every column that has the type, with its table. */
export const getColumnsWithType = (
    customType: DBCustomType,
    tables: DBTable[]
): { table: DBTable; field: DBField }[] =>
    tables.flatMap((table) =>
        table.fields
            .filter((field) => field.type.name === customType.name)
            .map((field) => ({ table, field }))
    );
