import type { Diagram } from '@/lib/domain/diagram';
import { generateDiagramId, generateId } from '@/lib/utils';
import type { DBTable } from '@/lib/domain/db-table';
import type { Cardinality, DBRelationship } from '@/lib/domain/db-relationship';
import type { DBField } from '@/lib/domain/db-field';
import { INDEX_TYPES, type DBIndex } from '@/lib/domain/db-index';
import type { DBCheckConstraint } from '@/lib/domain/db-check-constraint';
import {
    getPreferredSynonym,
    type DataType,
} from '@/lib/data/data-types/data-types';
import {
    resolveTypeText,
    sharesTypeNames,
    type ResolvedType,
} from '@/lib/data/data-types/resolve-type-text';
import type { DBDependency } from '@/lib/domain/db-dependency';
import { parseReferentialAction } from '@/lib/domain/db-relationship';
import { defaultSchemas } from '@/lib/data/default-schemas';
import { genericDataTypes } from '@/lib/data/data-types/generic-data-types';
import { defaultTableColor, viewColor } from '@/lib/colors';
import { DatabaseType } from '@/lib/domain/database-type';
import type { DBCustomType } from '@/lib/domain/db-custom-type';
import { DBCustomTypeKind } from '@/lib/domain/db-custom-type';
import { findByName } from './ddl/names';

// Common interfaces for SQL entities
export interface SQLColumn {
    name: string;
    type: string;
    nullable: boolean;
    primaryKey: boolean;
    unique: boolean;
    typeArgs?:
        | {
              length?: number;
              precision?: number;
              scale?: number;
          }
        | number[]
        | string;
    comment?: string;
    default?: string;
    increment?: boolean;
    collation?: string;
    /** Type as written, with its arguments, for types kept verbatim */
    rawType?: string;
}

export interface SQLCheckConstraint {
    expression: string;
}

export interface SQLTable {
    id: string;
    name: string;
    schema?: string;
    columns: SQLColumn[];
    indexes: SQLIndex[];
    checkConstraints?: SQLCheckConstraint[];
    comment?: string;
    order: number;
    isView?: boolean;
    isMaterializedView?: boolean;
    primaryKeyName?: string;
    /** In the order of the key, which can differ from that of the table */
    primaryKeyColumns?: string[];
}

export interface SQLIndex {
    name: string;
    columns: string[];
    unique: boolean;
    type?: string; // Index type (btree, hash, gin, gist, etc.)
}

export interface SQLForeignKey {
    name: string;
    sourceTable: string;
    sourceSchema?: string;
    sourceColumn: string;
    targetTable: string;
    targetSchema?: string;
    targetColumn: string;
    sourceTableId: string;
    targetTableId: string;
    updateAction?: string;
    deleteAction?: string;
    sourceCardinality?: Cardinality;
    targetCardinality?: Cardinality;
}

export interface SQLParserResult {
    tables: SQLTable[];
    relationships: SQLForeignKey[];
    types?: SQLCustomType[];
    enums?: SQLEnumType[];
    compositeTypes?: SQLCompositeType[];
    /** Table ids read by each view */
    viewDependencies?: { viewId: string; tableId: string }[];
    warnings?: string[];
}

export interface SQLCustomType {
    name: string;
    [key: string]: unknown;
}

export interface SQLEnumType {
    name: string;
    schema?: string;
    values: string[];
}

export interface SQLCompositeType {
    name: string;
    schema?: string;
    fields: { field: string; type: string }[];
}

// Map SQL data type to generic data type in our system
export function mapSQLTypeToGenericType(
    sqlType: string,
    databaseType?: DatabaseType
): DataType {
    if (!sqlType) {
        return genericDataTypes.find((t) => t.id === 'text')!;
    }

    // Normalize the SQL type to lowercase for consistency
    const normalizedSqlType = sqlType.toLowerCase();

    // Add special case handling for SQLite INTEGER type
    if (
        databaseType === DatabaseType.SQLITE &&
        (normalizedSqlType === 'integer' || normalizedSqlType === 'int')
    ) {
        return genericDataTypes.find((t) => t.id === 'integer')!;
    }

    // Get dialect-specific type mappings
    const dialectAffinity =
        (databaseType && typeAffinity[databaseType]) ||
        typeAffinity[DatabaseType.GENERIC];

    // Handle specific database dialect mappings
    if (databaseType) {
        // Try to find a mapping for the normalized type
        const typeMapping = dialectAffinity[normalizedSqlType];
        if (typeMapping) {
            const foundType = genericDataTypes.find(
                (t) => t.id === typeMapping
            );
            if (foundType) return foundType;
        }
    }

    // Try direct mapping by normalizing the input type
    const normalizedType = normalizedSqlType.replace(/\(.*\)/, '');
    const matchedType = genericDataTypes.find((t) => t.id === normalizedType);
    if (matchedType) return matchedType;

    // Generic type mappings as a fallback
    const typeMap: Record<string, string> = {
        int: 'integer',
        integer: 'integer',
        smallint: 'smallint',
        bigint: 'bigint',
        decimal: 'decimal',
        numeric: 'numeric',
        float: 'float',
        double: 'double',
        varchar: 'varchar',
        'character varying': 'varchar',
        char: 'char',
        character: 'char',
        text: 'text',
        boolean: 'boolean',
        bool: 'boolean',
        timestamp: 'timestamp',
        datetime: 'timestamp',
        date: 'date',
        time: 'time',
        json: 'json',
        jsonb: 'json',
        real: 'real',
        blob: 'blob',
    };

    const mappedType = typeMap[normalizedType];
    if (mappedType) {
        const foundType = genericDataTypes.find((t) => t.id === mappedType);
        if (foundType) return foundType;
    }

    // Default to text as last resort
    return LAST_RESORT_TYPE;
}

// A distinct object, so callers can tell "unknown" from a real text mapping
const LAST_RESORT_TYPE: DataType = {
    ...genericDataTypes.find((t) => t.id === 'text')!,
};

// Type affinity definitions for different database dialects
export const typeAffinity: Record<string, Record<string, string>> = {
    [DatabaseType.POSTGRESQL]: {
        // PostgreSQL data types (all lowercase for consistency)
        int: 'integer',
        integer: 'integer',
        int4: 'integer',
        smallint: 'smallint',
        int2: 'smallint',
        bigint: 'bigint',
        int8: 'bigint',
        // Serial types - map to themselves (they're valid PostgreSQL types)
        serial: 'serial',
        smallserial: 'smallserial',
        bigserial: 'bigserial',
        decimal: 'decimal',
        numeric: 'numeric',
        real: 'real',
        'double precision': 'double',
        float: 'float',
        float4: 'float',
        float8: 'double',
        boolean: 'boolean',
        bool: 'boolean',
        varchar: 'varchar',
        'character varying': 'varchar',
        char: 'char',
        character: 'char',
        text: 'text',
        date: 'date',
        timestamp: 'timestamp',
        time: 'time',
        json: 'json',
        jsonb: 'jsonb',
    },
    [DatabaseType.MYSQL]: {
        // MySQL data types (all lowercase for consistency)
        int: 'integer',
        integer: 'integer',
        smallint: 'smallint',
        tinyint: 'tinyint',
        bigint: 'bigint',
        decimal: 'decimal',
        numeric: 'numeric',
        float: 'float',
        double: 'double',
        boolean: 'tinyint',
        bool: 'tinyint',
        varchar: 'varchar',
        char: 'char',
        text: 'text',
        date: 'date',
        datetime: 'datetime',
        timestamp: 'timestamp',
        time: 'time',
        json: 'json',
    },
    [DatabaseType.MARIADB]: {
        // MariaDB data types (all lowercase for consistency)
        int: 'integer',
        integer: 'integer',
        smallint: 'smallint',
        tinyint: 'tinyint',
        bigint: 'bigint',
        decimal: 'decimal',
        numeric: 'numeric',
        float: 'float',
        double: 'double',
        boolean: 'tinyint',
        bool: 'tinyint',
        varchar: 'varchar',
        char: 'char',
        text: 'text',
        date: 'date',
        datetime: 'datetime',
        timestamp: 'timestamp',
        time: 'time',
        json: 'json',
    },
    [DatabaseType.SQL_SERVER]: {
        // SQL Server data types (all lowercase for consistency)
        int: 'integer',
        integer: 'integer',
        smallint: 'smallint',
        bigint: 'bigint',
        decimal: 'decimal',
        numeric: 'numeric',
        float: 'float',
        real: 'real',
        bit: 'bit',
        boolean: 'bit',
        bool: 'bit',
        varchar: 'varchar',
        nvarchar: 'nvarchar',
        char: 'char',
        nchar: 'nchar',
        text: 'text',
        ntext: 'ntext',
        date: 'date',
        datetime: 'datetime',
        datetime2: 'datetime2',
        time: 'time',
        uniqueidentifier: 'uniqueidentifier',
    },
    [DatabaseType.SQLITE]: {
        // SQLite storage classes (all lowercase for consistency)
        integer: 'integer',
        int: 'integer',
        bigint: 'bigint',
        smallint: 'smallint',
        tinyint: 'tinyint',
        real: 'real',
        float: 'real',
        double: 'real',
        numeric: 'real',
        decimal: 'real',
        text: 'text',
        varchar: 'text',
        char: 'text',
        blob: 'blob',
        binary: 'blob',
        varbinary: 'blob',
        timestamp: 'timestamp',
        datetime: 'timestamp',
        date: 'date',
        boolean: 'integer',
        bool: 'integer',
        time: 'text',
        json: 'text',
    },
    [DatabaseType.ORACLE]: {
        // Oracle data types (all lowercase for consistency)
        // Character types
        varchar2: 'varchar',
        nvarchar2: 'varchar',
        char: 'char',
        nchar: 'char',
        clob: 'text',
        nclob: 'text',
        long: 'text',
        // Numeric types
        number: 'numeric',
        integer: 'integer',
        int: 'integer',
        smallint: 'smallint',
        float: 'float',
        real: 'real',
        binary_float: 'float',
        binary_double: 'double',
        // Date/Time types
        date: 'date',
        timestamp: 'timestamp',
        'timestamp with time zone': 'timestamp',
        'timestamp with local time zone': 'timestamp',
        interval: 'interval',
        // Binary types
        blob: 'blob',
        raw: 'blob',
        'long raw': 'blob',
        bfile: 'blob',
        // Other types
        rowid: 'varchar',
        urowid: 'varchar',
        xmltype: 'text',
        json: 'json',
        boolean: 'boolean',
    },
    [DatabaseType.GENERIC]: {
        // Generic fallback types (all lowercase for consistency)
        integer: 'integer',
        int: 'integer',
        smallint: 'smallint',
        bigint: 'bigint',
        decimal: 'decimal',
        numeric: 'numeric',
        float: 'float',
        double: 'double',
        real: 'real',
        boolean: 'boolean',
        bool: 'boolean',
        varchar: 'varchar',
        'character varying': 'varchar',
        char: 'char',
        character: 'char',
        text: 'text',
        date: 'date',
        timestamp: 'timestamp',
        datetime: 'timestamp',
        time: 'time',
        json: 'json',
        jsonb: 'json',
        blob: 'blob',
    },
};

// CockroachDB uses PostgreSQL-compatible types - reference dynamically
typeAffinity[DatabaseType.COCKROACHDB] = typeAffinity[DatabaseType.POSTGRESQL];

// Convert SQLParserResult to a diagram
export function convertToDiagram(
    parserResult: SQLParserResult,
    sourceDatabaseType: DatabaseType,
    targetDatabaseType: DatabaseType,
    /** Receives what could not be carried into the diagram */
    warnings: string[] = []
): Diagram {
    // Create a mapping of old table IDs to new ones
    const tableIdMapping = new Map<string, string>();

    // Convert SQL tables to diagram tables
    const tables: DBTable[] = parserResult.tables.map((table, index) => {
        const row = Math.floor(index / 4);
        const col = index % 4;
        const tableSpacing = 300;
        const newId = generateId();
        tableIdMapping.set(table.id, newId);

        // Create fields from columns
        const fields: DBField[] = table.columns.map((column) => {
            const isArrayType = column.type.endsWith('[]');
            const resolvedType = resolveColumnType(
                column,
                [
                    ...(parserResult.enums ?? []),
                    ...(parserResult.compositeTypes ?? []),
                ],
                sourceDatabaseType,
                targetDatabaseType
            );

            return {
                id: generateId(),
                name: column.name,
                ...resolvedType,
                nullable: column.nullable,
                primaryKey: column.primaryKey,
                unique: column.unique,
                default: column.default || '',
                createdAt: Date.now(),
                increment: column.increment,
                isArray: isArrayType || undefined,
                ...(column.comment ? { comments: column.comment } : {}),
                ...(column.collation ? { collation: column.collation } : {}),
            };
        });

        // Create indexes
        const indexes = table.indexes
            .map((sqlIndex) => {
                const fieldIds = sqlIndex.columns
                    .map((columnName) => {
                        const field = findByName(fields, columnName);
                        if (!field) {
                            warnings.push(
                                `Index "${sqlIndex.name}" of table "${table.name}" names a missing column "${columnName}", which was left out of the index`
                            );
                            return null;
                        }
                        return field.id;
                    })
                    .filter((id): id is string => id !== null);

                // Only create index if at least one column was found
                if (fieldIds.length === 0) {
                    warnings.push(
                        `Index "${sqlIndex.name}" of table "${table.name}" has no existing columns and was skipped`
                    );
                    return null;
                }

                const index: DBIndex = {
                    id: generateId(),
                    name: sqlIndex.name,
                    fieldIds,
                    unique: sqlIndex.unique,
                    createdAt: Date.now(),
                };

                // Add type if specified (for GIN, HASH, etc.)
                const indexType = INDEX_TYPES.find(
                    (type) => type === sqlIndex.type?.toLowerCase()
                );
                if (indexType) {
                    index.type = indexType;
                } else if (sqlIndex.type) {
                    warnings.push(
                        `Index "${sqlIndex.name}" of table "${table.name}" uses the index type "${sqlIndex.type}", which is not kept`
                    );
                }

                return index;
            })
            .filter((idx): idx is DBIndex => idx !== null);

        const keyColumns = table.primaryKeyColumns ?? [];
        const keyFields = fields
            .filter((f) => f.primaryKey)
            .sort(
                (a, b) =>
                    keyColumns.indexOf(a.name) - keyColumns.indexOf(b.name)
            );
        if (
            keyFields.length > 0 &&
            (table.primaryKeyName || keyColumns.length > 1)
        ) {
            indexes.unshift({
                id: generateId(),
                name: table.primaryKeyName ?? '',
                fieldIds: keyFields.map((f) => f.id),
                unique: true,
                isPrimaryKey: true,
                createdAt: Date.now(),
            });
        }

        // Convert check constraints
        const checkConstraints: DBCheckConstraint[] | undefined =
            table.checkConstraints && table.checkConstraints.length > 0
                ? table.checkConstraints.map((c) => ({
                      id: generateId(),
                      expression: c.expression,
                      createdAt: Date.now(),
                  }))
                : undefined;

        return {
            id: newId,
            name: table.name,
            schema: table.schema || '',
            order: index,
            fields,
            indexes,
            checkConstraints,
            x: col * tableSpacing,
            y: row * tableSpacing,
            color: table.isView ? viewColor : defaultTableColor,
            isView: table.isView ?? false,
            ...(table.isMaterializedView ? { isMaterializedView: true } : {}),
            ...(table.comment ? { comments: table.comment } : {}),
            createdAt: Date.now(),
        } satisfies DBTable;
    });

    // Process relationships
    const relationships: DBRelationship[] = [];

    const findTable = (id: string, name: string, schema?: string) => {
        const mapped = tableIdMapping.get(id);
        return (
            tables.find((t) => t.id === mapped) ??
            tables.find((t) => t.name === name && schema === t.schema) ??
            tables.find((t) => t.name === name)
        );
    };
    const describe = (rel: SQLForeignKey) =>
        `Foreign key "${rel.name}" (${rel.sourceTable}.${rel.sourceColumn} -> ${rel.targetTable}.${rel.targetColumn})`;
    // A member of a composite key is not unique on its own
    const isUniqueField = (table: DBTable, field: DBField) =>
        field.unique ||
        (field.primaryKey &&
            table.fields.filter((f) => f.primaryKey).length === 1);

    parserResult.relationships.forEach((rel) => {
        const sourceTable = findTable(
            rel.sourceTableId,
            rel.sourceTable,
            rel.sourceSchema
        );
        const targetTable = findTable(
            rel.targetTableId,
            rel.targetTable,
            rel.targetSchema
        );

        if (!sourceTable || !targetTable) {
            warnings.push(
                `${describe(rel)} references a table that is not in the script and was skipped`
            );
            return;
        }
        const sourceTableId = sourceTable.id;
        const targetTableId = targetTable.id;

        const sourceField = findByName(sourceTable.fields, rel.sourceColumn);
        const targetField = findByName(targetTable.fields, rel.targetColumn);

        if (!sourceField || !targetField) {
            warnings.push(
                `${describe(rel)} references a column that does not exist and was skipped`
            );
            return;
        }

        // Use the cardinality from the SQL parser if available, otherwise determine it
        // Note: In SQLForeignKey, source = table with FK, target = referenced table
        // In DBRelationship, we want source = referenced table (PK), target = FK table
        // So we swap them here
        const sourceCardinality =
            rel.targetCardinality ||
            (isUniqueField(targetTable, targetField) ? 'one' : 'many');
        const targetCardinality =
            rel.sourceCardinality ||
            (isUniqueField(sourceTable, sourceField) ? 'one' : 'many');
        const onDelete = parseReferentialAction(rel.deleteAction);
        const onUpdate = parseReferentialAction(rel.updateAction);

        relationships.push({
            id: generateId(),
            name: rel.name,
            sourceSchema: targetTable.schema,
            targetSchema: sourceTable.schema,
            sourceTableId: targetTableId,
            targetTableId: sourceTableId,
            sourceFieldId: targetField.id,
            targetFieldId: sourceField.id,
            sourceCardinality,
            targetCardinality,
            ...(onDelete ? { onDelete } : {}),
            ...(onUpdate ? { onUpdate } : {}),
            createdAt: Date.now(),
        });
    });

    const dependencies: DBDependency[] = (
        parserResult.viewDependencies ?? []
    ).flatMap(({ viewId, tableId }) => {
        const view = tables.find((t) => t.id === tableIdMapping.get(viewId));
        const table = tables.find((t) => t.id === tableIdMapping.get(tableId));
        return view && table
            ? [
                  {
                      id: generateId(),
                      schema: table.schema,
                      tableId: table.id,
                      dependentSchema: view.schema,
                      dependentTableId: view.id,
                      createdAt: Date.now(),
                  },
              ]
            : [];
    });

    const schemaOf = (type: { schema?: string }) =>
        type.schema ?? defaultSchemas[targetDatabaseType];
    const customTypes = [
        ...(parserResult.enums ?? []).map((type) => ({
            id: generateId(),
            name: type.name,
            schema: schemaOf(type),
            kind: DBCustomTypeKind.enum,
            values: type.values,
        })),
        ...(parserResult.compositeTypes ?? []).map((type) => ({
            id: generateId(),
            name: type.name,
            schema: schemaOf(type),
            kind: DBCustomTypeKind.composite,
            fields: type.fields,
        })),
    ].map((type, order): DBCustomType => ({ ...type, order }));

    const diagram = {
        id: generateDiagramId(),
        name: `SQL Import (${sourceDatabaseType})`,
        databaseType: targetDatabaseType,
        tables,
        relationships,
        customTypes: customTypes.length > 0 ? customTypes : undefined,
        dependencies: dependencies.length > 0 ? dependencies : undefined,
        createdAt: new Date(),
        updatedAt: new Date(),
    };

    return diagram;
}

/** The type of a column as a script would write it */
const writeColumnType = ({ type, rawType, typeArgs }: SQLColumn): string => {
    if (rawType !== undefined) return rawType;
    const name = type.replace(/\[\]$/, '');
    const sizes = Array.isArray(typeArgs)
        ? typeArgs
        : typeof typeArgs === 'object'
          ? [typeArgs.length ?? typeArgs.precision, typeArgs.scale]
          : [typeArgs];
    const args = sizes.filter((size) => size !== undefined).join(',');
    return args && !name.includes('(') ? `${name}(${args})` : name;
};

interface NamedType {
    name: string;
    schema?: string;
}

const findCustomType = (
    column: SQLColumn,
    types: NamedType[]
): NamedType | undefined => {
    if (types.length === 0) return undefined;
    const written = [column.rawType, column.type].map((type) =>
        (type ?? '').replace(/\[\]$/, '')
    );
    const [name, schema] = [
        // Names made for inline enums can hold spaces, but have no quotes
        ...written.map((text): [string, undefined] => [text, undefined]),
        ...written.map(splitQualifiedName),
    ].find(([typeName]) =>
        types.some((type) => isSameText(type.name, typeName))
    ) ?? [undefined, undefined];
    const matches = types.filter((type) => isSameText(type.name, name));
    return (
        matches.find(
            (type) =>
                type.name === name &&
                (!schema || isSameText(type.schema, schema))
        ) ??
        matches.find((type) => type.name === name) ??
        matches[0]
    );
};

const isSameText = (a: string | undefined, b: string | undefined) =>
    (a ?? '').toLowerCase() === (b ?? '').toLowerCase();

/** `"billing"."Status"` -> ['Status', 'billing'] */
const splitQualifiedName = (text: string): [string, string | undefined] => {
    const parts = [
        ...text.matchAll(/"((?:[^"]|"")*)"|`([^`]*)`|([^.\s"`]+)/g),
    ].map((match) => match[1]?.replace(/""/g, '"') ?? match[2] ?? match[3]);
    return [parts[parts.length - 1] ?? '', parts[parts.length - 2]];
};

const NATIVE_DIALECTS = new Set([
    DatabaseType.CLICKHOUSE,
    DatabaseType.SNOWFLAKE,
    DatabaseType.BIGQUERY,
]);

const resolveColumnType = (
    column: SQLColumn,
    customTypes: NamedType[],
    sourceDatabaseType: DatabaseType,
    targetDatabaseType: DatabaseType
): ResolvedType => {
    // Inline ENUM(...) columns and CREATE TYPE
    const customType = findCustomType(column, customTypes);
    if (customType) {
        return { type: { id: customType.name, name: customType.name } };
    }

    const written = writeColumnType(column);
    if (
        NATIVE_DIALECTS.has(sourceDatabaseType) ||
        sharesTypeNames(sourceDatabaseType, targetDatabaseType)
    ) {
        return resolveTypeText(written, targetDatabaseType, sourceDatabaseType);
    }

    // A diagram of another kind, usually generic: use the names all databases
    // share, and the script's own type only when there is none
    const native = resolveTypeText(
        written,
        targetDatabaseType,
        sourceDatabaseType
    );
    const mapped = mapSQLTypeToGenericType(
        column.type.replace(/\[\]$/, ''),
        sourceDatabaseType
    );
    if (mapped === LAST_RESORT_TYPE) return native;

    const type = getPreferredSynonym(mapped.name, targetDatabaseType) ?? mapped;
    return {
        ...resolveTypeText(
            writeColumnType({ ...column, type: type.name, rawType: undefined }),
            targetDatabaseType,
            sourceDatabaseType
        ),
        type: { id: type.id, name: type.name },
    };
};
