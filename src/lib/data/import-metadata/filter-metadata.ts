import { generateTableKey } from '@/lib/domain/db-table';
import type { ColumnInfo } from './metadata-types/column-info';
import type { DBCustomTypeInfo } from './metadata-types/custom-type-info';
import type { DatabaseMetadata } from './metadata-types/database-metadata';

export interface SelectedTable {
    schema?: string | null;
    table: string;
    type: 'table' | 'view';
}

/** Reads `sales."Order Status"[]` or `numeric(10,2)` */
const readTypeName = (type: string): { schema?: string; name: string } => {
    const [, schema, name = type] =
        type.match(
            /^(?:("(?:[^"]|"")+"|[^".([]+)\.)?("(?:[^"]|"")+"|[^".([]+)/
        ) ?? [];
    const unquote = (text: string) =>
        text.startsWith('"') ? text.slice(1, -1).replace(/""/g, '"') : text;
    return { schema: schema && unquote(schema), name: unquote(name) };
};

/** The types of the columns, and those that these types are made of */
const findUsedTypes = (
    columns: ColumnInfo[],
    customTypes: DBCustomTypeInfo[]
): Set<DBCustomTypeInfo> => {
    const used = new Set<DBCustomTypeInfo>();
    const use = (type: string | null | undefined) => {
        if (!type) return;
        const { schema, name } = readTypeName(type);
        customTypes.forEach((customType) => {
            const isUsed =
                customType.type === name &&
                (!schema || customType.schema === schema);
            if (!isUsed || used.has(customType)) return;
            used.add(customType);
            use(customType.base_type);
            customType.fields?.forEach((field) => use(field.type));
        });
    };
    new Set(columns.map(({ type }) => type)).forEach(use);
    return used;
};

/** The metadata of the selected tables and views only */
export function filterMetadataByTables({
    metadata,
    selectedTables,
}: {
    metadata: DatabaseMetadata;
    selectedTables: SelectedTable[];
}): DatabaseMetadata {
    const selectedKeys = (type: SelectedTable['type']) =>
        new Set(
            selectedTables
                .filter((selected) => selected.type === type)
                .map(({ schema, table }) =>
                    generateTableKey({ schemaName: schema, tableName: table })
                )
        );
    const keyOf = (row: { schema: string; table: string }) =>
        generateTableKey({ schemaName: row.schema, tableName: row.table });
    const selectedTableKeys = selectedKeys('table');
    const selectedViewKeys = selectedKeys('view');

    const tables = metadata.tables.filter((table) =>
        selectedTableKeys.has(keyOf(table))
    );
    const views = metadata.views.filter(({ schema, view_name: table }) =>
        selectedViewKeys.has(keyOf({ schema, table }))
    );
    // Materialized views have indexes too
    const isSelected = (row: { schema: string; table: string }) =>
        selectedTableKeys.has(keyOf(row)) || selectedViewKeys.has(keyOf(row));

    // MySQL can name the referenced table in another case than its own
    const tableKeys = new Set(metadata.tables.map(keyOf));
    const keyInAnyCase = new Map(
        [...tableKeys].map((key) => [key.toLowerCase(), key])
    );
    const isReferenceSelected = (key: string) =>
        selectedTableKeys.has(
            tableKeys.has(key)
                ? key
                : (keyInAnyCase.get(key.toLowerCase()) ?? key)
        );

    const columns = metadata.columns.filter(isSelected);
    // A type comes along, unless only tables that stay behind use it
    const usedTypes = findUsedTypes(columns, metadata.custom_types);
    const typesOfOthers = findUsedTypes(
        metadata.columns.filter((column) => !isSelected(column)),
        metadata.custom_types
    );
    const schemas = new Set([...tables, ...views].map(({ schema }) => schema));

    return {
        ...metadata,
        tables,
        views,
        columns,
        pk_info: metadata.pk_info.filter(isSelected),
        // A relationship needs both of its tables
        fk_info: metadata.fk_info.filter(
            (key) =>
                isSelected(key) &&
                isReferenceSelected(
                    keyOf({
                        schema: key.reference_schema || key.schema,
                        table: key.reference_table,
                    })
                )
        ),
        indexes: metadata.indexes.filter(isSelected),
        check_constraints: metadata.check_constraints.filter(isSelected),
        custom_types: metadata.custom_types.filter(
            (type) =>
                usedTypes.has(type) ||
                (schemas.has(type.schema) && !typesOfOthers.has(type))
        ),
    };
}
