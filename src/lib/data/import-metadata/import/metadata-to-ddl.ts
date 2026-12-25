import { DatabaseType } from '@/lib/domain/database-type';
import {
    databasesWithSchemas,
    schemaNameToDomainSchemaName,
} from '@/lib/domain/db-schema';
import {
    isMySQLFamily,
    isPostgresFamily,
} from '@/lib/data/sql-export/engine/dialects';
import {
    createTable,
    parseDDL,
    plainExpression,
    readCatalogColumn,
} from '@/lib/data/sql-import/ddl/ddl-parser';
import type {
    DDLColumn,
    DDLName,
    DDLParseResult,
    DDLTable,
} from '@/lib/data/sql-import/ddl/ddl-types';
import { problemWarnings } from '@/lib/data/sql-import/ddl/import-ddl';
import {
    computedColumnWarning,
    expressionIndexWarning,
    partialIndexWarning,
} from '@/lib/data/sql-import/ddl/import-warnings';
import { sameName, splitPath } from '@/lib/data/sql-import/ddl/names';
import { resolveTypeAliases } from '@/lib/data/sql-import/ddl/type-aliases';
import type { ColumnInfo } from '../metadata-types/column-info';
import type { DatabaseMetadata } from '../metadata-types/database-metadata';
import type { ViewInfo } from '../metadata-types/view-info';

const groupBy = <T>(items: T[], keyOf: (item: T) => string): T[][] => {
    const groups = new Map<string, T[]>();
    items.forEach((item) => {
        const key = keyOf(item);
        const group = groups.get(key);
        if (group) group.push(item);
        else groups.set(key, [item]);
    });
    return [...groups.values()];
};

const byPosition = <T extends { position: number }>(a: T, b: T) =>
    a.position - b.position;

const tableKey = (row: { schema: string; table: string }) =>
    `${schemaNameToDomainSchemaName(row.schema) ?? ''}\u0000${row.table}`;

/** Names that databases make up for keys and indexes without one */
const MADE_UP_NAMES: Partial<Record<DatabaseType, RegExp>> = {
    [DatabaseType.MYSQL]: /^PRIMARY$/,
    [DatabaseType.MARIADB]: /^PRIMARY$/,
    [DatabaseType.SQLITE]: /^sqlite_autoindex_/,
    [DatabaseType.SQL_SERVER]: /^(PK|FK|UQ)__.*__[0-9A-F]{8,16}$/,
    [DatabaseType.ORACLE]: /^SYS_C\d+$/,
    [DatabaseType.SNOWFLAKE]: /^SYS_CONSTRAINT_/,
    [DatabaseType.BIGQUERY]: /\.(pk|fk)\$\d*$/,
};

/** Without the kinds that only say it is an index like any other */
const indexTypeOf = (
    type: string | null | undefined,
    databaseType: DatabaseType
): string | undefined => {
    const name = type?.toLowerCase();
    // CockroachDB's name for GIN
    if (name === 'inverted') return 'gin';
    if (name === 'btree' && isPostgresFamily(databaseType)) return name;
    return /^(b-?tree|normal|nonclustered|unique|prefix)?$/.test(name ?? '')
        ? undefined
        : name;
};

/** NO ACTION is what happens anyway, so catalogs list it for every key */
const actionOf = (
    definition: string | null | undefined,
    event: 'DELETE' | 'UPDATE'
): string | undefined =>
    definition?.match(
        new RegExp(
            `ON\\s+${event}\\s+(RESTRICT|CASCADE|SET[\\s_]+(?:NULL|DEFAULT))`,
            'i'
        )
    )?.[1];

/** The catalog of MySQL puts a backslash before each \ and ' of an expression */
const withoutEscapes = (
    expression: string,
    databaseType: DatabaseType
): string =>
    databaseType === DatabaseType.MYSQL
        ? expression.replace(/\\([\\'])/g, '$1')
        : expression;

/** The text as MySQL itself prints it in SHOW CREATE TABLE */
const mySQLText = (text: string): string =>
    `'${text
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "''")
        .replace(/\n/g, '\\n')
        .replace(/\r/g, '\\r')
        .replace(/\0/g, '\\0')}'`;

/**
 * MySQL lists a default without its quotes and tells expressions apart in
 * `extra`; MariaDB lists it as SQL. Both name ON UPDATE only in `extra`.
 */
const mySQLDefault = (
    { default: text, extra, type }: ColumnInfo,
    databaseType: DatabaseType
): string | undefined => {
    let value = text ?? undefined;
    if (value !== undefined && databaseType === DatabaseType.MYSQL) {
        const isNow =
            /^(timestamp|datetime)/i.test(type) &&
            /^current_timestamp(\(\d*\))?$/i.test(value);
        const isBits =
            /^(bit|(var)?binary)/i.test(type) && /^(b'|0x)/.test(value);
        if (/\bDEFAULT_GENERATED\b/i.test(extra ?? '') && !isNow) {
            value = `(${withoutEscapes(value, databaseType)})`;
        } else if (!isNow && !isBits) {
            value = mySQLText(value);
        }
    }
    const onUpdate = extra?.match(/\bon update (.+)$/i)?.[1];
    return onUpdate ? `${value ?? 'NULL'} ON UPDATE ${onUpdate}` : value;
};

const defaultOf = (
    column: ColumnInfo,
    databaseType: DatabaseType
): string | null | undefined =>
    isMySQLFamily(databaseType)
        ? mySQLDefault(column, databaseType)
        : column.default;

/**
 * Brings what a metadata query returned into the form in which SQL scripts
 * are read, so both kinds of import continue the same way.
 */
export const metadataToDDL = (
    metadata: DatabaseMetadata,
    databaseType: DatabaseType
): DDLParseResult => {
    const result: DDLParseResult = {
        tables: [],
        removedTables: [],
        enumTypes: [],
        compositeTypes: [],
        foreignKeys: [],
        comments: [],
        warnings: [],
        problems: [],
        tableStatements: 0,
        unreadTables: 0,
    };
    const { warnings } = result;
    const tables = new Map<string, DDLTable>();
    const hasSchemas = databasesWithSchemas.includes(databaseType);
    const givenName = (name: string | null | undefined): string | undefined =>
        name && !MADE_UP_NAMES[databaseType]?.test(name) ? name : undefined;
    const nameOf = (
        schema: string | null | undefined,
        name: string
    ): DDLName => {
        const known = hasSchemas && schemaNameToDomainSchemaName(schema);
        return splitPath(known ? [known, name] : [name]);
    };

    /** Reads the statements that create the tables and views, if it has them */
    const readStatements = () => {
        const written = [
            ...metadata.tables.map(({ schema, table: name, sql }) => ({
                schema,
                name,
                sql,
            })),
            ...metadata.views.map(({ schema, view_name: name, sql }) => ({
                schema,
                name,
                sql,
            })),
        ].filter(({ sql }) => sql);
        if (written.length === 0) return;

        const script = parseDDL(
            // A statement can end in a comment
            written.map(({ sql }) => sql).join('\n;\n'),
            databaseType
        );
        const messages = [...problemWarnings(script), ...script.warnings];
        written.forEach(({ schema, name }) => {
            const isRead = script.tables.some((table) =>
                sameName(table.name, nameOf(schema, name))
            );
            const isExplained = [
                ...script.removedTables.map((table) => table.name),
                ...messages,
            ].some((text) => text === name || text.includes(`"${name}"`));
            if (!isRead && !isExplained) {
                messages.push(
                    `The definition of "${name}" could not be read, so it is not in the diagram`
                );
            }
        });
        script.tables.forEach((table) => {
            const { schema, name } = table.name;
            tables.set(tableKey({ schema: schema ?? '', table: name }), table);
        });
        result.tables.push(...script.tables);
        result.foreignKeys.push(...script.foreignKeys);
        result.enumTypes.push(...script.enumTypes);
        result.compositeTypes.push(...script.compositeTypes);
        result.comments.push(...script.comments);
        warnings.push(...messages);
    };
    readStatements();

    const sourcesOf = (view: ViewInfo): DDLName[] => {
        if (view.sources) {
            return view.sources.map((source) =>
                nameOf(source.schema, source.table)
            );
        }
        const definition = view.view_definition;
        if (!definition) return [];
        // Some databases keep the whole statement, others only the query
        const [read] = [definition, `CREATE VIEW v AS ${definition}`].flatMap(
            (sql) => parseDDL(sql, databaseType).tables
        );
        return read?.sources ?? [];
    };

    metadata.tables.forEach((info) => {
        if (info.sql) return;
        const table = createTable(nameOf(info.schema, info.table), 0);
        table.comment = info.comment ?? undefined;
        if (/\bpartitioned\b/i.test(info.type ?? '')) {
            table.droppedClauses.push('PARTITION BY');
        }
        tables.set(tableKey(info), table);
        result.tables.push(table);
    });
    metadata.views.forEach((info) => {
        const { schema, view_name: name } = info;
        if (info.sql) return;
        const view = createTable(
            nameOf(schema, name),
            0,
            info.materialized ? 'materialized view' : 'view'
        );
        view.comment = info.comment ?? undefined;
        view.sources = sourcesOf(info);
        tables.set(tableKey({ schema, table: name }), view);
        result.tables.push(view);
    });

    groupBy(metadata.columns, tableKey).forEach((columns) => {
        const table = tables.get(tableKey(columns[0]));
        if (!table) return;
        // The statement of a view names its columns, but not their types
        const named = table.isView ? table.columns.splice(0) : [];
        if (table.columns.length > 0) return;
        const known = new Set<string>();
        columns
            .sort((a, b) => a.ordinal_position - b.ordinal_position)
            .forEach((info) => {
                if (known.has(info.name)) return;
                known.add(info.name);
                const column: DDLColumn = {
                    ...readCatalogColumn(
                        databaseType,
                        info.name,
                        info.type,
                        // MySQL repeats the default of the table for a view
                        info.is_generated || table.isView
                            ? null
                            : defaultOf(info, databaseType)
                    ),
                    // Undefined lets a domain or a Nullable() type decide
                    nullable:
                        info.nullable ||
                        databaseType === DatabaseType.CLICKHOUSE
                            ? undefined
                            : false,
                    increment: info.is_identity ?? false,
                    comment:
                        info.comment ??
                        named.find(({ name }) => name === info.name)?.comment,
                    collation: info.collation ?? undefined,
                };
                table.columns.push(column);
                if (info.is_generated) {
                    warnings.push(computedColumnWarning(table, column));
                }
            });
    });

    groupBy(
        metadata.indexes,
        (row) => `${tableKey(row)}\u0000${row.name}`
    ).forEach((rows) => {
        const [{ name, unique, index_type: type }] = rows;
        const table = tables.get(tableKey(rows[0]));
        if (!table) return;
        const columns = rows
            .sort((a, b) => a.column_position - b.column_position)
            .flatMap(({ column }) => column ?? []);
        if (columns.length < rows.length) {
            warnings.push(expressionIndexWarning(table, name));
            return;
        }
        const isPartial = rows.some(({ is_partial }) => is_partial);
        if (isPartial) {
            warnings.push(partialIndexWarning(table, name, unique));
        }
        table.indexes.push({
            name: givenName(name),
            columns,
            unique: unique && !isPartial,
            type: indexTypeOf(type, databaseType),
        });
    });

    groupBy(metadata.pk_info, tableKey).forEach((rows) => {
        const table = tables.get(tableKey(rows[0]));
        if (!table || table.primaryKey) return;
        const columns = [
            ...new Set(rows.sort(byPosition).map(({ column }) => column)),
        ];
        // Older results name the key only through its index; MySQL never does
        const index = isMySQLFamily(databaseType)
            ? undefined
            : table.indexes.find(
                  (item) =>
                      item.unique &&
                      item.columns.length === columns.length &&
                      item.columns.every((column) => columns.includes(column))
              );
        table.primaryKey = {
            name: givenName(rows[0].name ?? index?.name),
            columns,
        };
    });

    metadata.check_constraints.forEach((constraint) => {
        const table = tables.get(tableKey(constraint));
        const expression = withoutEscapes(constraint.expression, databaseType)
            // Some catalogs repeat the whole clause
            .replace(/^\s*CHECK\s*\(([\s\S]*)\)(\s+NOT VALID)?\s*$/i, '$1');
        table?.checks.push(plainExpression(expression, databaseType));
    });

    const withForeignKeys = [...result.foreignKeys];
    groupBy(
        metadata.fk_info,
        (row) => `${tableKey(row)}\u0000${row.foreign_key_name}`
    ).forEach((rows) => {
        rows.sort(byPosition);
        const [first] = rows;
        const isRead = withForeignKeys.some(({ table }) =>
            sameName(table, nameOf(first.schema, first.table))
        );
        if (isRead) return;
        const referencedColumns = rows.flatMap(
            ({ reference_column: column }) => column ?? []
        );
        result.foreignKeys.push({
            name: givenName(first.foreign_key_name),
            table: nameOf(first.schema, first.table),
            columns: rows.map(({ column }) => column),
            referencedTable: nameOf(
                first.reference_schema,
                first.reference_table
            ),
            referencedColumns:
                referencedColumns.length === rows.length
                    ? referencedColumns
                    : [],
            onDelete: actionOf(first.fk_def, 'DELETE'),
            onUpdate: actionOf(first.fk_def, 'UPDATE'),
            line: 0,
        });
    });

    metadata.custom_types.forEach((type) => {
        const name = nameOf(type.schema, type.type);
        if (type.kind === 'enum') {
            result.enumTypes.push({ name, values: type.values ?? [] });
        } else if (type.kind === 'composite') {
            result.compositeTypes.push({ name, fields: type.fields ?? [] });
        }
    });
    warnings.push(
        ...resolveTypeAliases(
            result.tables,
            metadata.custom_types
                .filter(({ kind }) => kind === 'domain')
                .map((type) => ({
                    name: nameOf(type.schema, type.type),
                    definition: {
                        ...readCatalogColumn(
                            databaseType,
                            type.type,
                            type.base_type ?? '',
                            type.default
                        ),
                        nullable: type.nullable === false ? false : undefined,
                    },
                    hasCheck: Boolean(type.has_check),
                }))
        )
    );

    // Catalogs have no order of their own, unlike scripts
    result.tables.sort(
        (a, b) =>
            Number(a.isView) - Number(b.isView) ||
            a.name.name.localeCompare(b.name.name, undefined, { numeric: true })
    );
    return result;
};
