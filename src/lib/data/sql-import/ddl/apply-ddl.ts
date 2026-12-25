import { generateId } from '@/lib/utils';
import { DatabaseType } from '@/lib/domain/database-type';
import { databaseSupportsArrays } from '@/lib/domain/database-capabilities';
import { defaultSchemas } from '@/lib/data/default-schemas';
import { isSerialTypeName } from '@/lib/data/sql-export/engine/canonical-types';
import {
    isMySQLFamily,
    isPostgresFamily,
} from '@/lib/data/sql-export/engine/dialects';
import type {
    SQLColumn,
    SQLEnumType,
    SQLForeignKey,
    SQLParserResult,
    SQLTable,
} from '../common';
import type {
    DDLColumn,
    DDLForeignKey,
    DDLIndex,
    DDLName,
    DDLParseResult,
    DDLTable,
} from './ddl-types';
import { droppedClauseWarnings } from './import-warnings';
import { findByName, sameText } from './names';
import { tokenizeSQL } from './tokenizer';

const CHARACTER_TYPE = /char|text|string|binary|bytes|raw|clob|bit/i;

/** `Nullable(String)` -> ['Nullable', 'String'] */
const unwrap = (type: string, wrapper: string): string | undefined => {
    const match = type.match(
        new RegExp(`^${wrapper}\\s*[(<]([\\s\\S]*)[)>]$`, 'i')
    );
    return match?.[1].trim();
};

const parseTypeArgs = (
    type: string,
    typeArgs: string | undefined
): SQLColumn['typeArgs'] => {
    if (!typeArgs) return undefined;
    if (/^max$/i.test(typeArgs)) return 'max';
    const [first, second] = typeArgs.split(',').map((arg) => parseInt(arg, 10));
    if (isNaN(first)) return undefined;
    return CHARACTER_TYPE.test(type)
        ? { length: first }
        : { precision: first, scale: isNaN(second) ? undefined : second };
};

export const ddlColumnToSQLColumn = (
    column: DDLColumn,
    databaseType: DatabaseType,
    isView = false
): SQLColumn => {
    let type = column.type || unknownType(databaseType, isView);
    let nullable = column.nullable;
    let isArray = column.isArray;

    if (databaseType === DatabaseType.CLICKHOUSE) {
        // Columns are NOT NULL unless wrapped in Nullable(). LowCardinality is
        // a storage hint, so only its effect on nullability matters here.
        nullable ??= /^(LowCardinality\s*\(\s*)?Nullable\s*\(/i.test(type);
        type = unwrap(type, 'Nullable') ?? type;
        if (/^LowCardinality\s*\(\s*Nullable/i.test(type)) {
            const inner = unwrap(unwrap(type, 'LowCardinality')!, 'Nullable');
            type = `LowCardinality(${inner})`;
        }
    }

    const element = databaseSupportsArrays(databaseType)
        ? unwrap(type, 'ARRAY')
        : undefined;
    if (element && !element.includes('[')) {
        type = element;
        isArray = true;
    }

    // Arguments move to the field only when they are plain sizes
    let rawType = type;
    const sized = type.match(/^([^(<]+)\(([\s\d,]+|max)\)(.*)$/is);
    const typeArgs = sized && parseTypeArgs(sized[1], sized[2]);
    if (sized && typeArgs) type = `${sized[1].trim()}${sized[3]}`;

    const isSerial = isSerialType(type, databaseType);
    // MySQL: short for BIGINT UNSIGNED NOT NULL AUTO_INCREMENT UNIQUE
    const isMySQLSerial = isSerial && isMySQLFamily(databaseType);
    if (isMySQLSerial) type = rawType = 'bigint unsigned';
    const isSequence = /^\(*\s*nextval\s*\(/i.test(column.default ?? '');
    // Snowflake alone lets a column that it numbers be empty
    const isNumbered =
        isSerial ||
        (column.increment && databaseType !== DatabaseType.SNOWFLAKE);

    return {
        name: column.name,
        type: `${type}${isArray ? '[]' : ''}`,
        rawType,
        nullable: nullable ?? !(column.primaryKey || isNumbered),
        primaryKey: column.primaryKey,
        unique: column.unique || isMySQLSerial,
        typeArgs: typeArgs ?? undefined,
        comment: column.comment,
        collation: column.collation,
        default: isSequence ? undefined : column.default,
        increment:
            column.increment || isSerial || isSequence ? true : undefined,
    };
};

const isSerialType = (type: string, databaseType: DatabaseType): boolean =>
    isPostgresFamily(databaseType)
        ? isSerialTypeName(type)
        : isMySQLFamily(databaseType) && sameText(type, 'serial');

/** What to call the type of a column when the script does not tell it */
const unknownType = (databaseType: DatabaseType, isView: boolean): string => {
    switch (databaseType) {
        case DatabaseType.SQL_SERVER:
            return 'nvarchar(max)';
        case DatabaseType.ORACLE:
            return 'VARCHAR2(4000)';
        case DatabaseType.CLICKHOUSE:
        case DatabaseType.BIGQUERY:
            return 'String';
        case DatabaseType.SQLITE:
            // A column without a type stores any value, like BLOB
            return isView ? 'text' : 'blob';
        default:
            return 'text';
    }
};

const EMPTY_RESULT: SQLParserResult = { tables: [], relationships: [] };

/**
 * Turns the reading of a script into tables, keys and custom types.
 * `fallback` is what another parser made of the same script: only tables the
 * DDL parser could not read are taken from it.
 */
export const applyDDL = (
    ddl: DDLParseResult,
    databaseType: DatabaseType,
    fallback: SQLParserResult = EMPTY_RESULT
): SQLParserResult => {
    const warnings = [...ddl.warnings];
    const defaultSchema = defaultSchemas[databaseType];
    const isSameTable = (name: DDLName, table: SQLTable) =>
        sameText(table.name, name.name) &&
        (!name.schema || !table.schema || sameText(table.schema, name.schema));

    const tables = ddl.tables.map(
        (ddlTable, order): SQLTable => ({
            id: generateId(),
            name: ddlTable.name.name,
            schema: ddlTable.name.schema ?? defaultSchema,
            columns: [],
            indexes: [],
            order,
            comment: ddlTable.comment,
            isView: ddlTable.isView || undefined,
            isMaterializedView: ddlTable.isMaterializedView || undefined,
        })
    );
    const onlyInFallback = fallback.tables.filter(
        (table) =>
            ![
                ...ddl.tables,
                ...ddl.removedTables.map((name) => ({ name })),
            ].some(({ name }) => isSameTable(name, table))
    );
    tables.push(...onlyInFallback);

    /** `near`: the schema of the statement that mentions the table */
    const findTable = (name: DDLName, near?: string): SQLTable | undefined => {
        const candidates = tables
            .filter((table) => sameText(table.name, name.name))
            // "User" and user can be two tables
            .sort(
                (a, b) =>
                    Number(b.name === name.name) - Number(a.name === name.name)
            );
        const inSchema = (schema: string | undefined) =>
            candidates.find((table) => sameText(table.schema, schema));
        if (name.schema) return inSchema(name.schema) ?? inSchema(undefined);
        return (
            (near ? inSchema(near) : undefined) ??
            inSchema(defaultSchema) ??
            candidates[0]
        );
    };

    /** View columns copy the definition of the table column they select */
    const viewColumns = (view: DDLTable): SQLColumn[] =>
        view.columns.flatMap((column) => {
            const plain = ddlColumnToSQLColumn(column, databaseType, true);
            if (!column.from || column.type) return [plain];
            const sources = column.from.sources.map((source) =>
                findTable(source, view.name.schema)
            );
            const copy = (source: SQLColumn): SQLColumn => ({
                ...source,
                name: column.name === '*' ? source.name : column.name,
                primaryKey: false,
                unique: false,
                increment: undefined,
                default: undefined,
            });
            if (column.name === '*') {
                const missing = column.from.sources.filter(
                    (_, index) => !sources[index]
                );
                if (missing.length > 0 || sources.length === 0) {
                    warnings.push(
                        `Line ${column.line}: the columns of view "${view.name.name}" selected with * come from ${missing.length > 0 ? `"${missing.map((source) => source.name).join('", "')}", which is not among the imported tables` : 'an unknown table'}, so they are not listed`
                    );
                }
                return sources.flatMap((source) =>
                    (source?.columns ?? []).map(copy)
                );
            }
            const match = sources
                .map(
                    (source) =>
                        source && findColumn(source, column.from!.column)
                )
                .find(Boolean);
            return [match ? copy(match) : plain];
        });

    ddl.tables.forEach((ddlTable, index) => {
        const table = tables[index];
        if (!ddlTable.isView) {
            table.columns = ddlTable.columns.map((column) =>
                ddlColumnToSQLColumn(column, databaseType)
            );
            addKeys(table, ddlTable, databaseType);
        }
    });
    warnings.push(...droppedClauseWarnings(ddl.tables));
    // Views may select from tables and views that are defined after them
    const resolved = new Set<DDLTable>();
    const resolveView = (view: DDLTable) => {
        if (!view.isView || resolved.has(view)) return;
        resolved.add(view);
        view.sources.forEach((source) => {
            const index = tables.indexOf(findTable(source, view.name.schema)!);
            if (ddl.tables[index]) resolveView(ddl.tables[index]);
        });
        const table = tables[ddl.tables.indexOf(view)];
        table.columns = viewColumns(view);
        // Materialized views can have indexes
        addKeys(table, view, databaseType);
    };
    ddl.tables.forEach(resolveView);

    ddl.comments.forEach(({ target, path, text }) => {
        const tablePath = target === 'column' ? path.slice(0, -1) : path;
        if (tablePath.length === 0) return;
        const table = findTable({
            parts: tablePath,
            name: tablePath[tablePath.length - 1],
            schema: tablePath[tablePath.length - 2],
        });
        if (!table) return;
        if (target === 'table') table.comment = text;
        else {
            const column = findColumn(table, path[path.length - 1]);
            if (column) column.comment = text;
        }
    });

    const viewDependencies = ddl.tables.flatMap((ddlTable, index) => {
        const view = tables[index];
        // A view can name a table twice, with and without its schema
        const sources = new Set(
            ddlTable.sources.map((source) =>
                findTable(source, ddlTable.name.schema)
            )
        );
        return [...sources].flatMap((table) =>
            table && table !== view
                ? [{ viewId: view.id, tableId: table.id }]
                : []
        );
    });

    const enums: SQLEnumType[] = ddl.enumTypes.map(({ name, values }) => ({
        name: name.name,
        schema: name.schema,
        values,
    }));
    enums.push(
        ...(fallback.enums ?? []).filter(
            (type) => !enums.some((known) => sameText(known.name, type.name))
        )
    );
    if (isMySQLFamily(databaseType)) {
        addInlineEnums(ddl, tables, enums, databaseType);
    }
    const compositeTypes = ddl.compositeTypes.map(({ name, fields }) => ({
        name: name.name,
        schema: name.schema,
        fields,
    }));

    const relationships = buildForeignKeys(
        ddl.foreignKeys,
        findTable,
        warnings
    );
    relationships.push(
        ...fallback.relationships.filter(
            (rel) =>
                onlyInFallback.some(
                    (table) =>
                        table.id === rel.sourceTableId ||
                        sameText(table.name, rel.sourceTable)
                ) &&
                // A composite key may be reported as one pair named "a, b"
                !rel.sourceColumn.includes(',') &&
                !relationships.some(
                    (known) =>
                        sameText(known.sourceTable, rel.sourceTable) &&
                        sameText(known.sourceColumn, rel.sourceColumn) &&
                        sameText(known.targetTable, rel.targetTable)
                )
        )
    );

    return {
        tables,
        relationships,
        ...(enums.length > 0 ? { enums } : {}),
        ...(compositeTypes.length > 0 ? { compositeTypes } : {}),
        viewDependencies,
        warnings,
    };
};

const findColumn = (table: SQLTable, name: string): SQLColumn | undefined =>
    findByName(table.columns, name);

const addKeys = (
    table: SQLTable,
    ddlTable: DDLTable,
    databaseType: DatabaseType
) => {
    if (ddlTable.checks.length > 0) {
        table.checkConstraints = ddlTable.checks.map((expression) => ({
            expression,
        }));
    }

    const { primaryKey } = ddlTable;
    if (primaryKey) {
        table.primaryKeyName = primaryKey.name;
        table.primaryKeyColumns = primaryKey.columns.flatMap((name) => {
            const column = findColumn(table, name);
            if (!column) return [];
            column.primaryKey = true;
            column.nullable = false;
            return [column.name];
        });
    }
    const keyColumns = table.columns.filter((column) => column.primaryKey);
    if (keyColumns.length === 1) {
        const [key] = keyColumns;
        key.unique = true;
        // SQLite numbers the rows of an INTEGER PRIMARY KEY by itself
        if (
            databaseType === DatabaseType.SQLITE &&
            sameText(key.type, 'integer')
        ) {
            key.increment = true;
        }
    }

    const sameColumns = (a: string[], b: string[]) =>
        a.length === b.length &&
        a.every(
            (name, index) =>
                sameText(name, b[index]) &&
                findColumn(table, name) === findColumn(table, b[index])
        );
    const isPrimaryKey = (columns: string[]) =>
        sameColumns(
            columns,
            primaryKey?.columns ?? keyColumns.map((column) => column.name)
        );
    const unnamed = (prefix: string, columns: string[]) =>
        `${prefix}_${table.name}_${columns.join('_')}`;

    [
        ...ddlTable.uniqueKeys.map((key) => ({ ...key, unique: true })),
        ...ddlTable.indexes,
    ].forEach((index: DDLIndex) => {
        const { name, unique } = index;
        // Some dumps create the index of a key first, then the key itself
        const isRepeated =
            unique &&
            (isPrimaryKey(index.columns) ||
                table.indexes.some(
                    (other) =>
                        other.unique &&
                        sameColumns(other.columns, index.columns)
                ));
        if (isRepeated) return;
        if (unique && index.columns.length === 1) {
            const column = findColumn(table, index.columns[0]);
            if (column) column.unique = true;
            if (!name) return;
        }
        table.indexes.push({
            name: name ?? unnamed(unique ? 'uq' : 'idx', index.columns),
            columns: index.columns,
            unique,
            type: index.type,
        });
    });

    // The columns of a longer key are unique together, so one that is unique
    // by itself as well needs an index to say so
    if (keyColumns.length > 1) {
        keyColumns
            .filter(
                ({ name, unique }) =>
                    unique &&
                    !table.indexes.some(
                        (index) =>
                            index.unique && sameColumns(index.columns, [name])
                    )
            )
            .forEach(({ name }) =>
                table.indexes.push({
                    name: unnamed('uq', [name]),
                    columns: [name],
                    unique: true,
                })
            );
    }
};

const buildForeignKeys = (
    foreignKeys: DDLForeignKey[],
    findTable: (name: DDLName, near?: string) => SQLTable | undefined,
    warnings: string[]
): SQLForeignKey[] => {
    const usedNames = new Map<string, number>();
    const found = new Map<string, { rows: SQLForeignKey[]; name?: string }>();

    return foreignKeys.flatMap((foreignKey) => {
        const { table, referencedTable, columns, line } = foreignKey;
        const source = findTable(table);
        if (!source) return [];
        const target = findTable(referencedTable, source.schema);
        const label = `Line ${line}: foreign key (${columns.join(', ')}) of "${table.name}"`;
        if (!target) {
            warnings.push(
                `${label} references "${referencedTable.name}", which is not among the imported tables, and was skipped`
            );
            return [];
        }

        const referencedColumns =
            foreignKey.referencedColumns.length > 0
                ? foreignKey.referencedColumns
                : target.columns
                      .filter((column) => column.primaryKey)
                      .map((column) => column.name);
        const pairs = columns.flatMap((name, index) => {
            const sourceColumn = findColumn(source, name)?.name;
            const targetColumn =
                referencedColumns[index] &&
                findColumn(target, referencedColumns[index])?.name;
            return sourceColumn && targetColumn
                ? [{ sourceColumn, targetColumn }]
                : [];
        });
        if (
            pairs.length < columns.length ||
            pairs.length !== referencedColumns.length
        ) {
            warnings.push(
                `${label} names columns that do not exist in "${source.name}" or "${target.name}" and was skipped`
            );
            return [];
        }

        // A key in the table can be repeated, with a name, by ALTER TABLE
        const id = JSON.stringify([source.id, target.id, pairs]);
        const known = found.get(id);
        if (known) {
            known.rows.forEach((row) => {
                if (!known.name && foreignKey.name) row.name = foreignKey.name;
                row.deleteAction ??= foreignKey.onDelete;
                row.updateAction ??= foreignKey.onUpdate;
            });
            known.name ??= foreignKey.name;
            return [];
        }

        // Rows sharing a name are one composite key, so two unnamed keys
        // between the same tables need different generated names
        const baseName =
            foreignKey.name ??
            `fk_${source.name}_${columns.join('_')}_${target.name}`;
        const uses = usedNames.get(`${source.id}.${baseName}`) ?? 0;
        usedNames.set(`${source.id}.${baseName}`, uses + 1);
        const name = uses === 0 ? baseName : `${baseName}_${uses + 1}`;
        const isUnique = isUniqueKey(source, columns);

        const rows = pairs.map(
            ({ sourceColumn, targetColumn }): SQLForeignKey => ({
                name,
                sourceTable: source.name,
                sourceSchema: source.schema,
                sourceColumn,
                targetTable: target.name,
                targetSchema: target.schema,
                targetColumn,
                sourceTableId: source.id,
                targetTableId: target.id,
                deleteAction: foreignKey.onDelete,
                updateAction: foreignKey.onUpdate,
                sourceCardinality: isUnique ? 'one' : 'many',
                targetCardinality: 'one',
            })
        );
        found.set(id, { rows, name: foreignKey.name });
        return rows;
    });
};

/** True when no two rows can share the same values in these columns */
const isUniqueKey = (table: SQLTable, columns: string[]): boolean => {
    const covers = (key: string[]) =>
        key.length > 0 &&
        key.every((name) => columns.some((column) => sameText(column, name)));

    return (
        covers(
            table.columns
                .filter((column) => column.primaryKey)
                .map((column) => column.name)
        ) ||
        table.columns.some(
            (column) => column.unique && covers([column.name])
        ) ||
        table.indexes.some((index) => index.unique && covers(index.columns))
    );
};

/**
 * MySQL declares enums inline; the diagram keeps them as custom types named
 * after the column, so the values survive an export.
 */
const addInlineEnums = (
    ddl: DDLParseResult,
    tables: SQLTable[],
    enums: SQLEnumType[],
    databaseType: DatabaseType
) => {
    ddl.tables.forEach((ddlTable, index) => {
        const table = tables[index];
        ddlTable.columns.forEach((ddlColumn) => {
            if (ddlColumn.baseType.toLowerCase() !== 'enum') return;
            const column = findColumn(table, ddlColumn.name);
            const values = tokenizeSQL(ddlColumn.typeArgs ?? '', databaseType)
                .tokens.filter(({ type }) => type === 'string')
                .map(({ value }) => value);
            if (!column || values.length === 0) return;

            const sameValues = enums.find(
                (candidate) =>
                    candidate.values.join('\u0000') === values.join('\u0000')
            );
            let name = sameValues?.name ?? `${table.name}_${column.name}`;
            for (
                let i = 2;
                !sameValues &&
                enums.some((candidate) => candidate.name === name);
                i++
            ) {
                name = `${table.name}_${column.name}_${i}`;
            }
            if (!sameValues) enums.push({ name, values });
            column.type = name;
            column.typeArgs = undefined;
            column.rawType = undefined;
        });
    });
};
