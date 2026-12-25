import { DatabaseType } from '@/lib/domain/database-type';
import type { Diagram } from '@/lib/domain/diagram';
import { compareTables, type DBTable } from '@/lib/domain/db-table';
import type { DBField } from '@/lib/domain/db-field';
import { getTablePrimaryKeyFields, type DBIndex } from '@/lib/domain/db-index';
import {
    DBCustomTypeKind,
    type DBCustomType,
} from '@/lib/domain/db-custom-type';
import type {
    DBRelationship,
    ReferentialAction,
} from '@/lib/domain/db-relationship';
import {
    supportsCheckConstraints,
    supportsIndexes,
} from '@/lib/domain/database-capabilities';
import { defaultSchemas } from '@/lib/data/default-schemas';
import {
    fieldToCanonicalType,
    isNullableTypeName,
    isSerialTypeName,
    parseCanonicalType,
    type CanonicalType,
} from './canonical-types';
import {
    dialectLabels,
    dialectRules,
    isMySQLFamily,
    isPostgresFamily,
} from './dialects';
import {
    NameRegistry,
    WarningCollector,
    quoteIdentifier,
    sanitizeIdentifier,
} from './identifiers';
import { renderType, type RenderedType } from './type-renderers';
import { renderNativeType } from './native-types';
import { canIndexInPostgres, postgresIndexPart } from './postgres-indexes';
import {
    parseDefault,
    renderDefault,
    translateExpression,
    type ColumnRef,
    type DefaultValue,
} from './expressions';

export interface ModelColumn {
    id: string;
    name: string;
    quoted: string;
    type: CanonicalType;
    rendered: RenderedType;
    sqlType: string;
    nullable: boolean;
    identity: boolean;
    defaultSql?: string;
    /** MySQL ON UPDATE CURRENT_TIMESTAMP */
    onUpdateSql?: string;
    unique: boolean;
    collation?: string;
    comment?: string;
    /** Trailing `-- Was: type` note for converted columns. */
    note?: string;
}

export interface ModelIndex {
    name: string;
    unique: boolean;
    columns: ModelColumn[];
    /** Column expressions, already quoted (MySQL prefixes, casts). */
    parts: string[];
    method?: string;
    comment?: string;
    note?: string;
}

export interface ModelTable {
    id: string;
    schema?: string;
    name: string;
    ref: string;
    columns: ModelColumn[];
    primaryKey?: { name?: string; columns: ModelColumn[] };
    /** Multi-column (or constraint-only) unique keys inside CREATE TABLE. */
    uniqueConstraints: { name?: string; columns: ModelColumn[] }[];
    checks: { name: string; sql: string }[];
    indexes: ModelIndex[];
    /** MySQL index declared inside CREATE TABLE (AUTO_INCREMENT needs it). */
    inlineKeys: ModelColumn[][];
    comment?: string;
    /** SQLite: system tables are only mentioned. */
    skipped?: string;
}

export interface ModelForeignKey {
    name: string;
    table: ModelTable;
    columns: ModelColumn[];
    refTable: ModelTable;
    refColumns: ModelColumn[];
    onDelete?: ReferentialAction;
    onUpdate?: ReferentialAction;
}

export interface ModelType {
    ref: string;
    kind: 'enum' | 'composite';
    values: string[];
    fields: { name: string; sql: string }[];
}

export interface ModelSequence {
    ref: string;
}

export interface ExportModel {
    /** PostgreSQL extensions the types and defaults come from */
    extensions: string[];
    source: DatabaseType;
    target: DatabaseType;
    schemas: string[];
    types: ModelType[];
    sequences: ModelSequence[];
    tables: ModelTable[];
    foreignKeys: ModelForeignKey[];
    views: string[];
    warnings: WarningCollector;
}

const SQLITE_SYSTEM_TABLES = /^sqlite_/i;
/** Neither a sorting key nor a minmax index takes these, not even in an array */
const NOT_COMPARABLE_IN_CLICKHOUSE =
    /\b(JSON|Object|Dynamic|Variant|(Simple)?AggregateFunction|QBit)\b/;

/** The type with NULL, which goes inside LowCardinality and not into containers */
const nullableInClickHouse = (type: string): string | undefined => {
    const inner = type.match(/^LowCardinality\((.*)\)$/)?.[1];
    if (inner) {
        return inner.startsWith('Nullable(')
            ? type
            : `LowCardinality(Nullable(${inner}))`;
    }
    const isNeverNull =
        /^(Array|Map|Tuple|Nested|Variant|Dynamic|(Simple)?AggregateFunction|Point|Ring|(Multi)?(LineString|Polygon))\b/;
    return isNeverNull.test(type) ? undefined : `Nullable(${type})`;
};

const describeAction = (action: ReferentialAction) => action.toUpperCase();

export const buildModel = (
    diagram: Diagram,
    target: DatabaseType
): ExportModel => {
    const source = diagram.databaseType;
    const same = source === target;
    const rules = dialectRules[target];
    const label = dialectLabels[target];
    const warnings = new WarningCollector();
    const registry = new NameRegistry(target);
    const customTypes = diagram.customTypes ?? [];
    const quote = (name: string) => quoteIdentifier(target, name);
    const checksSupported = supportsCheckConstraints(target);

    // Schemas
    const sourceDefault = defaultSchemas[source];
    const targetDefault = defaultSchemas[target];
    const droppedSchemas = new Set<string>();
    const mapSchema = (schema?: string | null): string | undefined => {
        const trimmed = schema?.trim();
        if (!trimmed) {
            return undefined;
        }
        if (rules.schemas === 'none') {
            if (trimmed !== sourceDefault) droppedSchemas.add(trimmed);
            return undefined;
        }
        if (target === DatabaseType.BIGQUERY) {
            return sanitizeIdentifier(target, trimmed);
        }
        if (!same && trimmed === sourceDefault) {
            return targetDefault;
        }
        return sanitizeIdentifier(target, trimmed);
    };
    const schemaRefs = new Set<string>();
    const qualify = (schema: string | undefined, name: string) => {
        if (schema) schemaRefs.add(schema);
        return schema ? `${quote(schema)}.${quote(name)}` : quote(name);
    };
    const subjectOf = (table: DBTable, field?: DBField) =>
        `${table.schema ? `${table.schema}.` : ''}${table.name}${field ? `.${field.name}` : ''}`;

    // Named types (PostgreSQL, CockroachDB)
    const types: ModelType[] = [];
    const typeRefs = new Map<string, string>();
    const namedType = (type: DBCustomType): string | undefined => {
        if (!rules.namedTypes) return undefined;
        const existing = typeRefs.get(type.id);
        if (existing) return existing;
        if (type.kind === DBCustomTypeKind.enum && !type.values?.length) {
            return undefined;
        }
        if (type.kind === DBCustomTypeKind.composite && !type.fields?.length) {
            return undefined;
        }
        const schema = mapSchema(type.schema);
        const name = registry.claim(`relation:${schema ?? ''}`, [type.name]);
        const ref = qualify(schema, name);
        typeRefs.set(type.id, ref);
        const fields =
            type.kind === DBCustomTypeKind.composite
                ? (type.fields ?? []).map((field) => {
                      const canonical = parseCanonicalType(
                          field.type,
                          source,
                          {},
                          customTypes
                      );
                      // The composite types of CockroachDB hold no arrays
                      const isJSON =
                          canonical.kind === 'array' &&
                          target === DatabaseType.COCKROACHDB;
                      const rendered = isJSON
                          ? { sql: 'jsonb', loss: 'array stored as jsonb' }
                          : renderType(canonical, {
                                target,
                                key: false,
                                namedType,
                                source,
                            });
                      if (rendered.loss) {
                          warnings.add(
                              `Composite type field approximated (${rendered.loss})`,
                              `${type.name}.${field.field}`
                          );
                      }
                      return {
                          name: sanitizeIdentifier(target, field.field),
                          sql: rendered.sql,
                      };
                  })
                : [];
        types.push({
            ref,
            kind: type.kind === DBCustomTypeKind.enum ? 'enum' : 'composite',
            values: type.values ?? [],
            fields,
        });
        return ref;
    };
    // Every custom type is kept when the target can hold it
    if (rules.namedTypes) {
        customTypes.forEach((type) => namedType(type));
    }

    // Tables
    const tables: ModelTable[] = [];
    const tableById = new Map<string, ModelTable>();
    const views: string[] = [];
    const sourceTables = [...(diagram.tables ?? [])]
        .sort(compareTables)
        .filter((table) => {
            if (table.isView) {
                views.push(subjectOf(table));
                return false;
            }
            return true;
        });
    if (views.length > 0) {
        warnings.add(
            'Views are not exported because the diagram does not store their definitions',
            views.join(', ')
        );
    }

    // Which columns take part in a key decides some target types. MySQL can
    // index the beginning of a long text, so an index leaves the type alone;
    // only a unique key of another database still needs the whole value.
    const indexesPrefixes = isMySQLFamily(target);
    const uniqueNeedsAll = !indexesPrefixes || !isMySQLFamily(source);
    const keyFieldIds = new Set<string>();
    sourceTables.forEach((table) => {
        table.fields.forEach((field) => {
            if (field.primaryKey || (field.unique && uniqueNeedsAll)) {
                keyFieldIds.add(field.id);
            }
        });
        table.indexes
            .filter((index) =>
                index.unique ? uniqueNeedsAll : !indexesPrefixes
            )
            .forEach((index) =>
                index.fieldIds.forEach((id) => keyFieldIds.add(id))
            );
    });
    (diagram.relationships ?? []).forEach((relationship) => {
        keyFieldIds.add(relationship.sourceFieldId);
        keyFieldIds.add(relationship.targetFieldId);
    });

    const buildColumn = (
        table: DBTable,
        field: DBField,
        name: string,
        tableModel: ModelTable,
        siblings: Map<string, ColumnRef>
    ): ModelColumn => {
        const subject = subjectOf(table, field);
        const key = keyFieldIds.has(field.id);
        let type = fieldToCanonicalType(
            field,
            source,
            customTypes,
            table.schema
        );
        const serial = isSerialTypeName(field.type.name);
        const parsedDefault: DefaultValue = field.default
            ? parseDefault(field.default, source)
            : { kind: 'none' };
        let identity =
            Boolean(field.increment) ||
            serial ||
            parsedDefault.kind === 'identity' ||
            // What SERIAL stands for in CockroachDB
            (!same &&
                /^unique_rowid\(\)$/i.test(field.default?.trim() ?? '')) ||
            (!same &&
                parsedDefault.kind === 'sequence' &&
                type.kind === 'integer');
        if (identity && type.kind !== 'integer') {
            if (type.kind === 'decimal' && !type.scale) {
                type = { kind: 'integer', bits: 64 };
            } else {
                warnings.add(
                    'Auto-increment only works on integer columns and was left out',
                    subject
                );
                identity = false;
            }
        }
        // Most databases count in signed integers of at most 64 bits
        const isTooWide =
            type.kind === 'integer' &&
            (type.bits > 64 || (type.bits === 64 && type.unsigned));
        if (identity && isTooWide && !isMySQLFamily(target)) {
            type = { kind: 'integer', bits: 64 };
        }

        const canonical = renderType(type, { target, key, namedType, source });
        let rendered = canonical;
        let nativeLoss: string | undefined;
        const shortenedForKey =
            key &&
            renderType(type, { target, key: false, namedType, source }).sql !==
                canonical.sql;
        // Custom types always go through the canonical renderer, which knows
        // how each target stores them (named type, ENUM, or text + CHECK)
        const custom =
            type.kind === 'enum' ||
            type.kind === 'set' ||
            type.kind === 'composite';
        if (same && !custom) {
            const native = renderNativeType(
                field,
                target,
                customTypes,
                table.schema,
                namedType
            );
            if (native?.isUserType) {
                rendered = { sql: native.sql, keyable: true };
                warnings.add(
                    `Not a built-in ${label} type; exported as written, so the database must already have it`,
                    `${subject} (${field.type.name})`
                );
            } else if (native && !shortenedForKey) {
                rendered = {
                    sql: native.sql,
                    keyable: canonical.keyable,
                };
                nativeLoss = native.loss;
            }
        }
        if (isPostgresFamily(target)) {
            rendered = {
                ...rendered,
                keyable: canIndexInPostgres('btree', rendered.sql, target),
            };
        } else if (target === DatabaseType.CLICKHOUSE) {
            rendered = {
                ...rendered,
                keyable: !NOT_COMPARABLE_IN_CLICKHOUSE.test(rendered.sql),
            };
        }
        const loss = nativeLoss ?? rendered.loss;
        if (loss) {
            warnings.add(`Type approximated (${loss})`, subject);
        }

        let nullable =
            (field.nullable ||
                (source === DatabaseType.CLICKHOUSE &&
                    // Array(Nullable(T)) is about the elements
                    !field.isArray &&
                    isNullableTypeName(field.type.name))) &&
            !field.primaryKey &&
            !identity;
        let sqlType = rendered.sql;
        if (target === DatabaseType.CLICKHOUSE) {
            sqlType = sqlType.replace(/^Nullable\((.*)\)$/, '$1');
            const nullableType = nullable && nullableInClickHouse(sqlType);
            if (nullableType) {
                sqlType = nullableType;
            } else if (nullable) {
                warnings.add(
                    'ClickHouse cannot store NULL in this type; the column is NOT NULL',
                    subject
                );
                nullable = false;
            }
        }
        if (target === DatabaseType.BIGQUERY && sqlType.startsWith('ARRAY<')) {
            // BigQuery arrays are never NULL and reject NOT NULL
            nullable = true;
        }

        const column: ModelColumn = {
            id: field.id,
            name,
            quoted: quote(name),
            type,
            rendered,
            sqlType,
            nullable,
            identity,
            unique: false,
        };

        // Type-level checks (enums as text, unsigned, JSON validation)
        if (rendered.check) {
            if (checksSupported) {
                tableModel.checks.push({
                    name: '',
                    sql: rendered.check(column.quoted),
                });
            } else {
                warnings.add(
                    `${label} has no CHECK constraints; a value rule was not exported`,
                    subject
                );
            }
        }

        if (
            !same &&
            (loss ||
                !sqlType
                    .toLowerCase()
                    .includes(
                        field.type.name
                            .toLowerCase()
                            .replace(/\(.*$/, '')
                            .trim()
                    ))
        ) {
            const arrayNote =
                type.kind === 'array' && !/\[\]|ARRAY|Array/.test(sqlType)
                    ? ` (${dialectLabels[source]} array)`
                    : '';
            column.note = `Was: ${field.type.name}${field.isArray && !field.type.name.endsWith(']') ? '[]' : ''}${arrayNote}`;
        }

        // Defaults
        if (field.default && !identity) {
            const ctx = {
                source,
                target,
                columns: siblings,
                type,
                sqlType: rendered.sql,
                nullable,
            };
            if (parsedDefault.kind === 'sequence') {
                const sequence = sequenceDefault(parsedDefault.name);
                if (sequence) {
                    column.defaultSql = sequence;
                } else {
                    warnings.add(
                        `Sequence default left out (${label} has no sequences)`,
                        subject
                    );
                }
            } else {
                const result = renderDefault(parsedDefault, ctx, field.default);
                if (result.sql) column.defaultSql = result.sql;
                if (result.loss)
                    warnings.add(
                        `Default value ${result.sql ? 'approximated' : 'not exported'} (${result.loss})`,
                        subject
                    );
            }
            if (/on\s+update\s+current_timestamp/i.test(field.default)) {
                if (isMySQLFamily(target)) {
                    const precision = sqlType.match(/\((\d+)\)/)?.[1];
                    column.onUpdateSql = `CURRENT_TIMESTAMP${precision ? `(${precision})` : ''}`;
                } else {
                    const hasTriggers = ![
                        DatabaseType.CLICKHOUSE,
                        DatabaseType.SNOWFLAKE,
                        DatabaseType.BIGQUERY,
                    ].includes(target);
                    warnings.add(
                        `${label} has no ON UPDATE CURRENT_TIMESTAMP; ${hasTriggers ? 'use a trigger' : 'not exported'}`,
                        subject
                    );
                }
            }
        }

        // Column-level check stored on the field
        if (field.check?.trim()) {
            addCheck(
                tableModel,
                field.check,
                siblings,
                subjectOf(table, field)
            );
        }

        if (field.comments?.trim()) {
            column.comment = field.comments;
        }

        if (field.collation?.trim()) {
            // Like und:ci in BigQuery and sr_RS@latin in PostgreSQL
            if (same && /^[\w.:@-]+$/.test(field.collation.trim())) {
                column.collation = field.collation.trim();
            } else {
                warnings.add('Column collations are not carried over', subject);
            }
        }
        return column;
    };

    const sequences: ModelSequence[] = [];
    const sequenceRefs = new Map<string, string>();
    const sequenceDefault = (rawName: string): string | undefined => {
        if (!rules.sequences || !same) return undefined;
        const parts = splitQualifiedName(rawName, source).map((part) =>
            sanitizeIdentifier(target, part)
        );
        const ref = parts.map(quote).join('.');
        if (!sequenceRefs.has(ref)) {
            sequenceRefs.set(ref, ref);
            if (parts.length > 1) schemaRefs.add(parts[0]);
            sequences.push({ ref });
        }
        switch (target) {
            case DatabaseType.POSTGRESQL:
            case DatabaseType.COCKROACHDB:
                return `nextval('${ref.replace(/'/g, "''")}')`;
            case DatabaseType.SQL_SERVER:
                return `NEXT VALUE FOR ${ref}`;
            case DatabaseType.MARIADB:
                return `NEXTVAL(${ref})`;
            default:
                return `${ref}.NEXTVAL`;
        }
    };

    const addCheck = (
        table: ModelTable,
        expression: string,
        columns: Map<string, ColumnRef>,
        subject: string
    ) => {
        if (!checksSupported) {
            warnings.add(
                `${label} has no CHECK constraints; not exported`,
                `${subject}: ${expression.trim()}`
            );
            return;
        }
        const translated = translateExpression(expression, {
            source,
            target,
            columns,
        });
        if ('error' in translated) {
            warnings.add(
                'CHECK constraint not exported',
                `${subject}: ${expression.trim()} (${translated.error})`
            );
            return;
        }
        table.checks.push({ name: '', sql: translated.sql });
    };

    sourceTables.forEach((table) => {
        if (table.fields.length === 0 && !rules.emptyTables) {
            warnings.add(
                `${label} cannot create a table without columns; skipped`,
                subjectOf(table)
            );
            return;
        }
        const schema = mapSchema(table.schema);
        const scope = `relation:${schema ?? ''}`;
        const name = registry.claim(scope, [table.name || 'unnamed_table'], {
            caseSensitive: !rules.caseInsensitive,
        });
        if (name !== table.name) {
            warnings.add(`Table renamed to ${name}`, subjectOf(table));
        }
        const model: ModelTable = {
            id: table.id,
            schema,
            name,
            ref: qualify(schema, name),
            columns: [],
            uniqueConstraints: [],
            checks: [],
            indexes: [],
            inlineKeys: [],
            comment: table.comments?.trim() || undefined,
        };
        if (
            target === DatabaseType.SQLITE &&
            SQLITE_SYSTEM_TABLES.test(table.name)
        ) {
            model.skipped = 'SQLite system table';
            warnings.add(
                'SQLite system tables are not exported',
                subjectOf(table)
            );
            tables.push(model);
            tableById.set(table.id, model);
            return;
        }

        const siblings = new Map<string, ColumnRef>();
        const names = table.fields.map((field) => {
            const columnName = registry.claim(
                `column:${table.id}`,
                [field.name || 'unnamed_column'],
                { caseSensitive: !rules.caseInsensitive }
            );
            if (columnName !== field.name) {
                warnings.add(
                    `Column renamed to ${columnName}`,
                    subjectOf(table, field)
                );
            }
            siblings.set(field.name, {
                name: columnName,
                type: fieldToCanonicalType(
                    field,
                    source,
                    customTypes,
                    table.schema
                ),
            });
            return columnName;
        });
        table.fields.forEach((field, i) => {
            model.columns.push(
                buildColumn(table, field, names[i], model, siblings)
            );
        });

        // Single identity per table
        const identities = model.columns.filter((column) => column.identity);
        if (rules.singleIdentity && identities.length > 1) {
            identities.slice(1).forEach((column) => {
                column.identity = false;
                warnings.add(
                    `${label} allows one auto-increment column per table; dropped`,
                    `${model.name}.${column.name}`
                );
            });
        }

        // Primary key
        const pkFields = getTablePrimaryKeyFields(table);
        if (pkFields.length > 0) {
            const columns = pkFields
                .map((field) =>
                    model.columns.find((column) => column.id === field.id)
                )
                .filter((column): column is ModelColumn => Boolean(column));
            const unkeyable = columns.filter(
                (column) => !column.rendered.keyable
            );
            if (unkeyable.length > 0) {
                warnings.add(
                    `${label} cannot use this column type in a primary key; the key was not exported`,
                    unkeyable
                        .map((column) => `${model.name}.${column.name}`)
                        .join(', ')
                );
            } else {
                model.primaryKey = {
                    name: primaryKeyName(model, table, columns),
                    columns,
                };
            }
        }

        // Unique columns
        table.fields.forEach((field) => {
            if (!field.unique) return;
            const column = model.columns.find((c) => c.id === field.id)!;
            const hasIndex = table.indexes.some(
                ({ unique, fieldIds }) =>
                    unique && fieldIds.length === 1 && fieldIds[0] === field.id
            );
            if (field.primaryKey) {
                // Older diagram files leave the mark on the first column when
                // a key gets a second one, so it may not be meant
                if (pkFields.length > 1 && !hasIndex) {
                    warnings.add(
                        'Only the whole primary key is unique in the script; add a unique index if this column alone has to be unique as well',
                        subjectOf(table, field)
                    );
                }
                return;
            }
            // A long text needs an index of its own, which follows below
            if (hasIndex && hasPrefix([column])) return;
            addUnique(model, [column], undefined, subjectOf(table, field));
        });

        // Indexes and unique indexes
        table.indexes.forEach((index) => addIndex(model, table, index));

        // Identity columns need a key in MySQL
        if (isMySQLFamily(target)) {
            model.columns
                .filter((column) => column.identity)
                .forEach((column) => {
                    const leads =
                        model.primaryKey?.columns[0] === column ||
                        column.unique ||
                        model.uniqueConstraints.some(
                            (u) => u.columns[0] === column
                        );
                    if (!leads) {
                        model.inlineKeys.push([column]);
                        warnings.add(
                            `${label} needs an index on an AUTO_INCREMENT column; one was added`,
                            `${model.name}.${column.name}`
                        );
                    }
                });
        }
        if (target === DatabaseType.SQLITE) {
            model.columns
                .filter((column) => column.identity)
                .forEach((column) => {
                    const single =
                        model.primaryKey?.columns.length === 1 &&
                        model.primaryKey.columns[0] === column;
                    if (!single) {
                        column.identity = false;
                        warnings.add(
                            'SQLite only auto-increments a single-column INTEGER PRIMARY KEY; dropped',
                            `${model.name}.${column.name}`
                        );
                    }
                });
        }
        if (target === DatabaseType.CLICKHOUSE) {
            model.columns
                .filter((column) => column.identity)
                .forEach((column) => {
                    column.identity = false;
                    warnings.add(
                        'ClickHouse has no auto-increment columns; dropped',
                        `${model.name}.${column.name}`
                    );
                });
        }

        // Table checks
        (table.checkConstraints ?? [])
            .filter((check) => check.expression?.trim())
            .forEach((check) =>
                addCheck(model, check.expression, siblings, subjectOf(table))
            );

        tables.push(model);
        tableById.set(table.id, model);
    });

    if (droppedSchemas.size > 0) {
        warnings.add(
            `${label} has no schemas; schema names were dropped`,
            Array.from(droppedSchemas).join(', ')
        );
    }
    if (rules.schemas === 'comment') {
        const created = Array.from(schemaRefs);
        if (created.length > 0) {
            warnings.add(
                'Oracle schemas are users and must exist before running the script',
                created.join(', ')
            );
        }
    }
    if (!rules.namedTypes) {
        const unused = customTypes.filter(
            (type) =>
                !(diagram.tables ?? []).some((table) =>
                    table.fields.some(
                        (field) =>
                            field.type.name
                                .replace(/(\[\d*\])+$/, '')
                                .toLowerCase() === type.name.toLowerCase()
                    )
                )
        );
        if (unused.length > 0) {
            warnings.add(
                `${label} has no named types; unused custom types were not exported`,
                unused.map((type) => type.name).join(', ')
            );
        }
    }

    // Foreign keys
    const foreignKeys: ModelForeignKey[] = [];
    buildForeignKeys();

    if (target === DatabaseType.ORACLE) {
        // Oracle refuses an index on the columns of a key (ORA-01408)
        tables.forEach((table) => {
            const listOf = (columns: ModelColumn[]) =>
                columns.map(({ id }) => id).join(',');
            const keys = new Set([
                listOf(table.primaryKey?.columns ?? []),
                ...table.uniqueConstraints.map((key) => listOf(key.columns)),
                ...table.columns.filter((c) => c.unique).map((c) => c.id),
            ]);
            table.indexes = table.indexes.filter(
                (index) => !keys.has(listOf(index.columns))
            );
        });
    }

    return {
        source,
        target,
        extensions:
            target === DatabaseType.POSTGRESQL ? findExtensions(tables) : [],
        schemas: Array.from(schemaRefs).sort(),
        types,
        sequences,
        tables,
        foreignKeys,
        views,
        warnings,
    };

    // ---- helpers sharing the closure ----

    function constraintScope(table: ModelTable) {
        return rules.foreignKeyNameScope === 'table'
            ? `constraint:${table.id}`
            : `constraint:${table.schema ?? ''}`;
    }

    function indexScope(table: ModelTable) {
        return rules.indexNameScope === 'table'
            ? `index:${table.id}`
            : `relation:${table.schema ?? ''}`;
    }

    function hasUniqueKey(table: ModelTable, columns: ModelColumn[]): boolean {
        const same = (list: ModelColumn[]) =>
            list.length === columns.length &&
            list.every((column) => columns.includes(column));
        return (
            (table.primaryKey && same(table.primaryKey.columns)) ||
            (columns.length === 1 && columns[0].unique) ||
            table.uniqueConstraints.some((unique) => same(unique.columns)) ||
            table.indexes.some((index) => index.unique && same(index.columns))
        );
    }

    function addUnique(
        table: ModelTable,
        columns: ModelColumn[],
        indexName: string | undefined,
        subject: string
    ): boolean {
        if (!rules.uniqueConstraints) {
            warnings.add(
                `${label} has no UNIQUE constraints; not exported`,
                subject
            );
            return false;
        }
        const unkeyable = columns.filter((column) => !column.rendered.keyable);
        if (unkeyable.length > 0) {
            warnings.add(
                `${label} cannot use this column type in a unique key; not exported`,
                subject
            );
            return false;
        }
        if (hasUniqueKey(table, columns)) return true;
        // Oracle and Snowflake need a constraint (FK targets, no indexes)
        const asConstraint =
            target === DatabaseType.ORACLE ||
            target === DatabaseType.SNOWFLAKE ||
            (columns.length === 1 && !hasPrefix(columns));
        if (asConstraint && columns.length === 1 && !indexName) {
            columns[0].unique = true;
            return true;
        }
        if (asConstraint) {
            table.uniqueConstraints.push({
                columns,
                name: indexName
                    ? registry.claim(constraintScope(table), [indexName])
                    : undefined,
            });
            return true;
        }
        table.indexes.push({
            name: registry.claim(indexScope(table), [
                indexName ??
                    `${table.name}_${columns.map((c) => c.name).join('_')}_key`,
                `${table.name}_${indexName ?? columns.map((c) => c.name).join('_')}`,
            ]),
            unique: true,
            columns,
            parts: indexParts(columns, subject),
        });
        return true;
    }

    /** Whether MySQL can only index the beginning of one of the columns */
    function hasPrefix(columns: ModelColumn[]): boolean {
        return (
            isMySQLFamily(target) &&
            mysqlIndexParts(columns, target).some(({ prefix }) => prefix)
        );
    }

    /** What an index lists: the columns, or in MySQL also their beginning */
    function indexParts(
        columns: ModelColumn[],
        subject: string,
        method?: string
    ): string[] {
        if (isPostgresFamily(target)) {
            return columns.map((column) =>
                postgresIndexPart(method, column, target)
            );
        }
        // FULLTEXT and SPATIAL indexes take the whole column
        if (!isMySQLFamily(target) || method) {
            return columns.map((column) => column.quoted);
        }
        const parts = mysqlIndexParts(columns, target);
        const prefix = parts.find((part) => part.prefix)?.prefix;
        if (prefix) {
            warnings.add(
                `${label} indexes long text by its first ${prefix} characters`,
                subject
            );
        }
        return parts.map((part) => part.sql);
    }

    /** The name the user gave the primary key, if it can be kept */
    function primaryKeyName(
        model: ModelTable,
        table: DBTable,
        columns: ModelColumn[]
    ): string | undefined {
        const index = table.indexes.find((other) => other.isPrimaryKey);
        if (
            !index ||
            !rules.namedPrimaryKeys ||
            isGeneratedKeyName(index, model, columns, [source, target])
        ) {
            return undefined;
        }
        const name = sanitizeIdentifier(target, index.name.trim());
        // The key and its index share the name
        return registry.reserve(constraintScope(model), name) &&
            registry.reserve(indexScope(model), name)
            ? name
            : undefined;
    }

    function addIndex(model: ModelTable, table: DBTable, index: DBIndex) {
        if (index.isPrimaryKey) return;
        const columns = index.fieldIds
            .map((id) => model.columns.find((column) => column.id === id))
            .filter((column): column is ModelColumn => Boolean(column));
        if (columns.length === 0) return;
        const subject = `${subjectOf(table)} index ${index.name || '(unnamed)'}`;
        const sameOrder = (list: ModelColumn[] = []) =>
            list.length === columns.length &&
            list.every((c, i) => columns[i] === c);
        /** Whether the key or an earlier index of this kind does the work */
        const isCovered = (kind: string | undefined): boolean => {
            if (!kind && sameOrder(model.primaryKey?.columns)) return true;
            const repeated = model.indexes.find(
                (existing) =>
                    sameOrder(existing.columns) &&
                    (existing.unique || !index.unique) &&
                    // A full-text index is no replacement for a plain one
                    existing.method === kind
            );
            if (!repeated) return false;
            if (index.name.trim() && index.name !== repeated.name) {
                warnings.add(
                    `Index left out because ${repeated.name} has the same columns`,
                    subject
                );
            }
            return true;
        };
        const kind =
            index.unique ||
            isPlainIndex(index) ||
            target === DatabaseType.CLICKHOUSE
                ? undefined
                : index.type?.toUpperCase();
        if (isCovered(kind)) return;
        if (columns.length === 1 && columns[0].unique && index.unique) {
            // MySQL needs the key of an AUTO_INCREMENT column right away
            const suffices =
                columns[0].identity ||
                isGeneratedKeyName(index, model, columns, [source, target]);
            if (suffices) return;
            // The index takes over from UNIQUE, so its name is kept
            columns[0].unique = false;
        }
        if (index.unique) {
            // A user-named unique index: keep the name
            if (
                target === DatabaseType.ORACLE ||
                target === DatabaseType.SNOWFLAKE ||
                !rules.uniqueConstraints
            ) {
                addUnique(model, columns, index.name || undefined, subject);
                return;
            }
            if (columns.some((column) => !column.rendered.keyable)) {
                warnings.add(
                    `${label} cannot index this column type; unique index not exported`,
                    subject
                );
                return;
            }
        } else if (!supportsIndexes(target)) {
            warnings.add(
                `${label} has no secondary indexes; not exported`,
                subject
            );
            return;
        }

        let method: string | undefined;
        let note: string | undefined;
        const type = index.type ?? undefined;

        if (target === DatabaseType.CLICKHOUSE) {
            if (columns.some((column) => !column.rendered.keyable)) {
                warnings.add(
                    'ClickHouse cannot build a minmax index on this column type; not exported',
                    subject
                );
                return;
            }
            warnings.add(
                'ClickHouse has no B-tree indexes; exported as a minmax data skipping index',
                subject
            );
            if (index.unique) {
                warnings.add('ClickHouse cannot enforce uniqueness', subject);
            }
        } else if (isPostgresFamily(target)) {
            const canUse = (name: string) =>
                columns.every((column) =>
                    canIndexInPostgres(name, column.sqlType, target)
                );
            if (type && type !== 'btree') {
                const isAllowed =
                    canUse(type) &&
                    !index.unique &&
                    (type !== 'hash' || columns.length === 1);
                if (isAllowed) method = type.toUpperCase();
                else {
                    note =
                        POSTGRES_INDEX_NOTES[type] ??
                        `${type.toUpperCase()} index downgraded to BTREE`;
                }
            }
            if (!method && !canUse('btree')) {
                warnings.add(
                    `${label} cannot build a B-tree index on this column type; not exported`,
                    subject
                );
                return;
            }
        } else if (isMySQLFamily(target)) {
            if (
                type === 'fulltext' &&
                columns.every((column) => column.type.kind === 'string')
            ) {
                method = 'FULLTEXT';
            } else if (
                type === 'spatial' &&
                columns.length === 1 &&
                columns[0].type.kind === 'spatial' &&
                !columns[0].nullable
            ) {
                method = 'SPATIAL';
            } else {
                if (type && type !== 'btree') {
                    note = `${type.toUpperCase()} index downgraded to BTREE`;
                }
                if (columns.some((column) => column.type.kind === 'spatial')) {
                    warnings.add(
                        `${label} indexes geometry only with a SPATIAL index on one NOT NULL column; not exported`,
                        subject
                    );
                    return;
                }
            }
        } else {
            if (
                type &&
                type !== 'btree' &&
                !(
                    target === DatabaseType.SQL_SERVER &&
                    (type === 'nonclustered' || type === 'clustered')
                )
            ) {
                note = `${type.toUpperCase()} index downgraded to BTREE`;
            }
            if (
                target === DatabaseType.SQL_SERVER &&
                type === 'clustered' &&
                source === target
            ) {
                method = 'CLUSTERED';
            }
            if (columns.some((column) => !column.rendered.keyable)) {
                warnings.add(
                    `${label} cannot index this column type; not exported`,
                    subject
                );
                return;
            }
        }
        // Without its own kind, the index may repeat a plain one
        if (kind && !method && isCovered(undefined)) return;
        if (note) {
            warnings.add(note, subject);
        }

        const indexName = registry.claim(indexScope(model), [
            index.name?.trim() ||
                `${model.name}_${columns.map((c) => c.name).join('_')}_idx`,
            `${model.name}_${index.name?.trim() || 'idx'}`,
        ]);
        if (
            index.name?.trim() &&
            indexName !== sanitizeIdentifier(target, index.name.trim())
        ) {
            warnings.add(
                `Index renamed to ${indexName} because index names must be unique`,
                subject
            );
        }
        model.indexes.push({
            name: indexName,
            unique: index.unique,
            columns,
            parts: indexParts(columns, subject, method),
            method,
            note,
            comment: index.comments?.trim() || undefined,
        });
    }

    function buildForeignKeys() {
        type Pair = {
            relationship: DBRelationship;
            sourceTable: ModelTable;
            targetTable: ModelTable;
            sourceColumn: ModelColumn;
            targetColumn: ModelColumn;
        };
        const groups: Pair[][] = [];
        const groupByKey = new Map<string, Pair[][]>();
        const tableName = (id: string) => {
            const table = diagram.tables?.find((t) => t.id === id);
            return table ? subjectOf(table) : 'a removed table';
        };

        (diagram.relationships ?? []).forEach((relationship) => {
            const sourceTable = tableById.get(relationship.sourceTableId);
            const targetTable = tableById.get(relationship.targetTableId);
            const subject = `${relationship.name || '(unnamed)'} (${tableName(relationship.sourceTableId)} - ${tableName(relationship.targetTableId)})`;
            if (
                !sourceTable ||
                !targetTable ||
                sourceTable.skipped ||
                targetTable.skipped
            ) {
                warnings.add(
                    'Relationship not exported because one side is a view or was not exported',
                    subject
                );
                return;
            }
            const sourceColumn = sourceTable.columns.find(
                (c) => c.id === relationship.sourceFieldId
            );
            const targetColumn = targetTable.columns.find(
                (c) => c.id === relationship.targetFieldId
            );
            if (!sourceColumn || !targetColumn) {
                warnings.add(
                    'Relationship not exported because a column no longer exists',
                    subject
                );
                return;
            }
            const pair: Pair = {
                relationship,
                sourceTable,
                targetTable,
                sourceColumn,
                targetColumn,
            };
            const name = relationship.name?.trim();
            if (!name) {
                groups.push([pair]);
                return;
            }
            const key = `${name}\u0000${relationship.sourceTableId}\u0000${relationship.targetTableId}`;
            const candidates = groupByKey.get(key) ?? [];
            groupByKey.set(key, candidates);
            // Pairs that reuse a column cannot belong to the same composite key
            const group = candidates.find(
                (g) =>
                    !g.some(
                        (p) =>
                            p.sourceColumn === sourceColumn ||
                            p.targetColumn === targetColumn
                    )
            );
            if (group) {
                group.push(pair);
            } else {
                const created = [pair];
                candidates.push(created);
                groups.push(created);
            }
        });

        const cascadeGraphs = {
            delete: new Map<string, Set<string>>(),
            update: new Map<string, Set<string>>(),
        };
        type Key = {
            relationship: DBRelationship;
            fkTable: ModelTable;
            fkColumns: ModelColumn[];
            refTable: ModelTable;
            refColumns: ModelColumn[];
            subject: string;
        };
        const keys: Key[] = [];
        // Run in this order once all keys are known and their types agree
        const steps: (() => void)[] = [];

        groups.forEach((group) => {
            const first = group[0];
            const subject = `${first.relationship.name || '(unnamed)'} (${first.sourceTable.name} - ${first.targetTable.name})`;
            const sourceColumns = group.map((p) => p.sourceColumn);
            const targetColumns = group.map((p) => p.targetColumn);
            const cardinalities = new Set(
                group.map(
                    (p) =>
                        `${p.relationship.sourceCardinality}:${p.relationship.targetCardinality}`
                )
            );
            const [only] = Array.from(cardinalities);
            let side: 'source' | 'target' | 'junction';
            const sourceIsKey = hasUniqueKey(first.sourceTable, sourceColumns);
            const targetIsKey = hasUniqueKey(first.targetTable, targetColumns);
            if (cardinalities.size === 1 && only === 'many:one')
                side = 'source';
            else if (
                cardinalities.size === 1 &&
                (only === 'one:many' || only === 'one:one')
            )
                side = 'target';
            else if (group.length > 1 && sourceIsKey) side = 'target';
            else if (group.length > 1 && targetIsKey) side = 'source';
            else if (cardinalities.size === 1 && only === 'many:many')
                side = 'junction';
            else side = 'target';

            if (side === 'junction') {
                steps.push(() =>
                    createJunction(
                        group.map((p) => p.relationship),
                        first.sourceTable,
                        sourceColumns,
                        first.targetTable,
                        targetColumns,
                        (fkTable, refTable, fkColumns) =>
                            resolveActions(
                                first.relationship,
                                fkTable,
                                refTable,
                                fkColumns,
                                subject
                            )
                    )
                );
                return;
            }

            const fkTable =
                side === 'source' ? first.sourceTable : first.targetTable;
            const refTable =
                side === 'source' ? first.targetTable : first.sourceTable;
            let fkColumns = side === 'source' ? sourceColumns : targetColumns;
            let refColumns = side === 'source' ? targetColumns : sourceColumns;

            if (only === 'one:one' && !hasUniqueKey(fkTable, fkColumns)) {
                warnings.add(
                    'One-to-one relationship whose foreign key columns are not unique; the database will allow many rows',
                    `${fkTable.name}(${fkColumns.map((c) => c.name).join(', ')})`
                );
            }

            if (rules.foreignKeys === 'none') {
                warnings.add(
                    `${label} has no foreign keys; relationship not exported`,
                    subject
                );
                return;
            }

            // Order the pairs like the referenced key
            const keyOrder =
                refTable.primaryKey &&
                hasSameSet(refTable.primaryKey.columns, refColumns)
                    ? refTable.primaryKey.columns
                    : (refTable.uniqueConstraints.find((u) =>
                          hasSameSet(u.columns, refColumns)
                      )?.columns ??
                      refTable.indexes.find(
                          (i) => i.unique && hasSameSet(i.columns, refColumns)
                      )?.columns);
            if (keyOrder && group.length > 1) {
                const order = keyOrder.map((column) =>
                    refColumns.indexOf(column)
                );
                fkColumns = order.map((i) => fkColumns[i]);
                refColumns = order.map((i) => refColumns[i]);
            }

            if (target === DatabaseType.BIGQUERY) {
                if (
                    !refTable.primaryKey ||
                    !hasSameSet(refTable.primaryKey.columns, refColumns)
                ) {
                    warnings.add(
                        'BigQuery foreign keys must reference the primary key; not exported',
                        subject
                    );
                    return;
                }
            } else if (!hasUniqueKey(refTable, refColumns)) {
                const added = addUnique(
                    refTable,
                    refColumns,
                    undefined,
                    `${refTable.name}(${refColumns.map((c) => c.name).join(', ')})`
                );
                if (!added) {
                    warnings.add(
                        'Foreign key not exported because the referenced columns cannot be unique',
                        subject
                    );
                    return;
                }
                warnings.add(
                    'Added a UNIQUE constraint because foreign keys must reference unique columns',
                    `${refTable.name}(${refColumns.map((c) => c.name).join(', ')})`
                );
            }
            if (
                [...fkColumns, ...refColumns].some(
                    (column) => !column.rendered.keyable
                )
            ) {
                warnings.add(
                    `${label} cannot use this column type in a foreign key; not exported`,
                    subject
                );
                return;
            }

            const key: Key = {
                relationship: first.relationship,
                fkTable,
                fkColumns,
                refTable,
                refColumns,
                subject,
            };
            keys.push(key);
            steps.push(() => addForeignKey(key));
        });

        alignKeyTypes(keys);
        steps.forEach((run) => run());

        /**
         * A type can become another one for reasons only one side has, such as
         * auto-increment. Both ends of a key had the same before, so the
         * column that refers follows. A key can refer to a column that is
         * part of a key itself, hence the repetition.
         */
        function alignKeyTypes(allKeys: Key[]) {
            if (same) return;
            const aligned = new Set<ModelColumn>();
            let hasChanged = true;
            for (let round = 0; hasChanged && round < 20; round++) {
                hasChanged = false;
                allKeys.forEach(({ fkColumns, refColumns }) =>
                    fkColumns.forEach((column, i) => {
                        const ref = refColumns[i];
                        if (
                            column === ref ||
                            column.identity ||
                            keyFamily(column.type) !== keyFamily(ref.type) ||
                            canReference(target, column.sqlType, ref.sqlType)
                        ) {
                            return;
                        }
                        column.sqlType = ref.sqlType;
                        column.type = ref.type;
                        column.rendered = ref.rendered;
                        aligned.add(column);
                        hasChanged = true;
                    })
                );
            }
            aligned.forEach((column) => {
                const table = tables.find(({ columns }) =>
                    columns.includes(column)
                );
                warnings.add(
                    'Type changed to match the column that the foreign key refers to',
                    `${table?.name}.${column.name} (${column.sqlType})`
                );
            });
        }

        function addForeignKey(key: Key) {
            const { fkTable, fkColumns, refTable, refColumns, subject } = key;
            const mismatches = fkColumns.flatMap((column, i) => {
                const ref = refColumns[i];
                return canReference(target, column.sqlType, ref.sqlType)
                    ? []
                    : [{ column, ref }];
            });
            const describePair = ({ column, ref }: (typeof mismatches)[0]) =>
                `${fkTable.name}.${column.name} (${column.sqlType}) -> ${refTable.name}.${ref.name} (${ref.sqlType})`;
            const impossible = mismatches.filter(
                ({ column, ref }) =>
                    keyFamily(column.type) !== keyFamily(ref.type)
            );
            if (impossible.length > 0) {
                warnings.add(
                    `${label} has no foreign keys between columns of different types; not exported`,
                    impossible.map(describePair).join(', ')
                );
                return;
            }
            mismatches.forEach((pair) =>
                warnings.add(
                    `Foreign key column type differs from the referenced column; ${label} may reject it`,
                    describePair(pair)
                )
            );

            const actions = resolveActions(
                key.relationship,
                fkTable,
                refTable,
                fkColumns,
                subject
            );
            const derived = `fk_${fkTable.name}_${fkColumns.map((c) => c.name).join('_')}_${refTable.name}_${refColumns.map((c) => c.name).join('_')}`;
            const name = registry.claim(constraintScope(fkTable), [
                key.relationship.name?.trim() || derived,
            ]);
            foreignKeys.push({
                name,
                table: fkTable,
                columns: fkColumns,
                refTable,
                refColumns,
                ...actions,
            });
        }

        function resolveActions(
            relationship: DBRelationship,
            fkTable: ModelTable,
            refTable: ModelTable,
            fkColumns: ModelColumn[],
            subject: string
        ): { onDelete?: ReferentialAction; onUpdate?: ReferentialAction } {
            const result: {
                onDelete?: ReferentialAction;
                onUpdate?: ReferentialAction;
            } = {};
            (['onDelete', 'onUpdate'] as const).forEach((which) => {
                const action = relationship[which];
                if (!action || action === 'no action') return;
                const allowed =
                    which === 'onDelete' ? rules.onDelete : rules.onUpdate;
                const clause = which === 'onDelete' ? 'ON DELETE' : 'ON UPDATE';
                if (!allowed.includes(action)) {
                    if (action === 'restrict' && allowed.includes('no action'))
                        return;
                    warnings.add(
                        `${label} does not support ${clause} ${describeAction(action)}; left out`,
                        subject
                    );
                    return;
                }
                if (
                    action === 'set null' &&
                    fkColumns.some((column) => !column.nullable)
                ) {
                    if (
                        isMySQLFamily(target) ||
                        target === DatabaseType.SQL_SERVER
                    ) {
                        warnings.add(
                            `${clause} SET NULL needs nullable columns; left out`,
                            subject
                        );
                        return;
                    }
                    warnings.add(
                        `${clause} SET NULL on a NOT NULL column will fail when it fires`,
                        subject
                    );
                }
                if (
                    target === DatabaseType.SQL_SERVER &&
                    action !== 'restrict'
                ) {
                    const graph =
                        cascadeGraphs[
                            which === 'onDelete' ? 'delete' : 'update'
                        ];
                    if (!addCascadeEdge(graph, refTable.id, fkTable.id)) {
                        warnings.add(
                            `SQL Server rejects multiple or cyclic cascade paths; ${clause} ${describeAction(action)} replaced by NO ACTION`,
                            subject
                        );
                        return;
                    }
                }
                result[which] = action;
            });
            return result;
        }
    }

    function createJunction(
        relationships: DBRelationship[],
        sourceTable: ModelTable,
        sourceColumns: ModelColumn[],
        targetTable: ModelTable,
        targetColumns: ModelColumn[],
        actionsFor: (
            fkTable: ModelTable,
            refTable: ModelTable,
            fkColumns: ModelColumn[]
        ) => { onDelete?: ReferentialAction; onUpdate?: ReferentialAction }
    ) {
        const relationship = relationships[0];
        const keyFor = (table: ModelTable, columns: ModelColumn[]) =>
            hasUniqueKey(table, columns) || !table.primaryKey
                ? columns
                : table.primaryKey.columns;
        const sourceKey = keyFor(sourceTable, sourceColumns);
        const targetKey = keyFor(targetTable, targetColumns);
        const schema = targetTable.schema ?? sourceTable.schema;
        const name = registry.claim(`relation:${schema ?? ''}`, [
            `${sourceTable.name}_${targetTable.name}`,
        ]);
        const junction: ModelTable = {
            id: `junction:${relationship.id}`,
            schema,
            name,
            ref: qualify(schema, name),
            columns: [],
            uniqueConstraints: [],
            checks: [],
            indexes: [],
            inlineKeys: [],
            comment:
                `Junction table for the many-to-many relationship ${relationship.name || ''}`.trim(),
        };
        const copy = (table: ModelTable, column: ModelColumn): ModelColumn => {
            const columnName = registry.claim(`column:${junction.id}`, [
                `${table.name}_${column.name}`,
            ]);
            const sqlType = column.sqlType.replace(/^Nullable\((.*)\)$/, '$1');
            return {
                ...column,
                id: `${junction.id}:${table.id}:${column.id}`,
                name: columnName,
                quoted: quote(columnName),
                sqlType,
                nullable: false,
                identity: false,
                defaultSql: undefined,
                onUpdateSql: undefined,
                unique: false,
                comment: undefined,
                note: undefined,
                collation: column.collation,
            };
        };
        const left = sourceKey.map((column) => copy(sourceTable, column));
        const right = targetKey.map((column) => copy(targetTable, column));
        junction.columns = [...left, ...right];
        junction.primaryKey = { columns: junction.columns };
        tables.push(junction);
        warnings.add(
            'Many-to-many relationship cannot be a single foreign key, so a junction table was added',
            `${name} for ${relationship.name || '(unnamed)'} (${sourceTable.name} - ${targetTable.name})`
        );
        [
            [left, sourceTable, sourceKey],
            [right, targetTable, targetKey],
        ].forEach(([columns, refTable, refColumns]) => {
            const ref = refTable as ModelTable;
            const refCols = refColumns as ModelColumn[];
            if (rules.foreignKeys === 'none') return;
            if (!hasUniqueKey(ref, refCols)) {
                if (
                    !addUnique(
                        ref,
                        refCols,
                        undefined,
                        `${ref.name}(${refCols.map((c) => c.name).join(', ')})`
                    )
                )
                    return;
                warnings.add(
                    'Added a UNIQUE constraint because foreign keys must reference unique columns',
                    `${ref.name}(${refCols.map((c) => c.name).join(', ')})`
                );
            }
            if (
                target === DatabaseType.BIGQUERY &&
                !(ref.primaryKey && hasSameSet(ref.primaryKey.columns, refCols))
            ) {
                return;
            }
            foreignKeys.push({
                name: registry.claim(constraintScope(junction), [
                    `fk_${junction.name}_${ref.name}`,
                ]),
                table: junction,
                columns: columns as ModelColumn[],
                refTable: ref,
                refColumns: refCols,
                ...actionsFor(junction, ref, columns as ModelColumn[]),
            });
        });
    }
};

const POSTGRES_EXTENSIONS: [name: string, types: RegExp, defaults: RegExp][] = [
    ['citext', /^citext\b/, /::citext\b/],
    ['hstore', /^hstore\b/, /\bhstore\(|::hstore\b/],
    ['ltree', /^(ltree|lquery|ltxtquery)\b/, /::ltree\b/],
    ['postgis', /^(geometry|geography)\b/, /\bst_\w+\(/],
    ['vector', /^(vector|halfvec|sparsevec)\b/, /::vector\b/],
    ['uuid-ossp', /^$/, /\buuid_generate_v\d/],
    ['pgcrypto', /^$/, /\b(gen_random_bytes|gen_salt|crypt|digest)\(/],
];

const findExtensions = (tables: ModelTable[]): string[] => {
    const columns = tables.flatMap((table) => table.columns);
    return POSTGRES_EXTENSIONS.filter(([, types, defaults]) =>
        columns.some(
            (column) =>
                types.test(column.sqlType) ||
                defaults.test(column.defaultSql?.toLowerCase() ?? '')
        )
    ).map(([name]) => name);
};

/** Whether one of the databases chose the name, or would choose the same one */
const isGeneratedKeyName = (
    { name }: DBIndex,
    table: ModelTable,
    columns: ModelColumn[],
    databases: DatabaseType[]
): boolean => {
    const given = name.trim().toLowerCase();
    if (/^($|primary$|sqlite_autoindex_|sys_c\d+$|(pk|uq)__)/.test(given)) {
        return true;
    }
    const generated: string[] = [];
    if (databases.some(isPostgresFamily)) {
        const columnNames = columns.map((column) => column.name).join('_');
        generated.push(
            `${table.name}_pkey`,
            `${table.name}_${columnNames}_key`
        );
    }
    if (databases.some(isMySQLFamily)) generated.push(columns[0].name);
    return generated.some((other) => other.toLowerCase() === given);
};

const POSTGRES_INDEX_NOTES: Partial<Record<string, string>> = {
    gin: 'GIN needs array, jsonb, tsvector or hstore columns; created as B-tree',
    gist: 'GiST needs geometric, network, range or text search columns; created as B-tree',
};

const isPlainIndex = ({ type }: DBIndex): boolean =>
    !type || ['btree', 'nonclustered', 'index'].includes(type);

/** Keys hold 3072 bytes: 768 characters of up to four bytes */
const MYSQL_KEY_LENGTH = 768;

/**
 * The columns of a MySQL index. A long text needs a prefix length, and so do
 * the longest columns when the key would become too long.
 */
const mysqlIndexParts = (
    columns: ModelColumn[],
    target: DatabaseType
): { sql: string; prefix?: number }[] => {
    const lengths = columns.map(({ sqlType }) => {
        const [, kind, length] =
            /^(?:var)?(char|binary)\((\d+)\)/i.exec(sqlType) ?? [];
        if (!length) return 2;
        return Number(length) / (kind.toLowerCase() === 'binary' ? 4 : 1);
    });
    const isTooLong =
        lengths.reduce((sum, length) => sum + length, 0) > MYSQL_KEY_LENGTH;
    const prefix = Math.min(
        255,
        Math.floor((MYSQL_KEY_LENGTH - columns.length * 2) / columns.length)
    );
    return columns.map(({ quoted, sqlType }, i) => {
        if (/^json\b/i.test(sqlType) && target === DatabaseType.MYSQL) {
            return { sql: `(CAST(${quoted} AS CHAR(${prefix})))`, prefix };
        }
        // The whole of a TINYTEXT is 255 bytes
        if (/^tinytext\b/i.test(sqlType)) {
            return { sql: `${quoted}(63)`, prefix: 63 };
        }
        const isLong =
            /^((tiny|medium|long)?(text|blob)|json)\b/i.test(sqlType) ||
            (isTooLong && lengths[i] > prefix);
        return isLong
            ? { sql: `${quoted}(${prefix})`, prefix }
            : { sql: quoted };
    });
};

const hasSameSet = (a: ModelColumn[], b: ModelColumn[]) =>
    a.length === b.length && a.every((column) => b.includes(column));

/** Kinds of types whose values can be compared, so a key can join them */
const keyFamily = (type: CanonicalType): string => {
    switch (type.kind) {
        case 'integer':
        case 'decimal':
        case 'float':
            return 'number';
        case 'enum':
            return 'string';
        case 'opaque':
            return type.name;
        default:
            return type.kind;
    }
};

const INTEGER = /^(tinyint|smallint|int|mediumint|bigint)$/;
const TEXT = /^(text|(var)?char|character(varying)?|string|n(var)?char)$/;

/** Whether the database takes a foreign key between columns of these types */
const canReference = (
    target: DatabaseType,
    column: string,
    referenced: string
): boolean => {
    const [type, other] = [column, referenced].map(normalizeType);
    // SQLite compares anything with anything
    if (type === other || target === DatabaseType.SQLITE) return true;
    // Here even the length has to be the same
    if (target === DatabaseType.SQL_SERVER) return false;
    const [name, otherName] = [type, other].map((sql) =>
        sql.replace(/\(.*?\)/g, '')
    );
    if (name === otherName) return true;
    const isPostgres = isPostgresFamily(target);
    // An integer can refer to any number, but not the other way round
    const isWider =
        target === DatabaseType.POSTGRESQL &&
        /^(numeric|decimal|real|doubleprecision)$/.test(otherName);
    return (
        (isPostgres &&
            INTEGER.test(name) &&
            (INTEGER.test(otherName) || isWider)) ||
        ((isPostgres || isMySQLFamily(target)) &&
            TEXT.test(name) &&
            TEXT.test(otherName))
    );
};

const normalizeType = (sql: string) =>
    sql
        .toLowerCase()
        .replace(/^nullable\((.*)\)$/, '$1')
        .replace(/\s+/g, '')
        // A serial column is stored as its integer type, so a key that
        // references one is not a type mismatch.
        .replace(/^(int4|integer|serial4?)$/, 'int')
        .replace(/^(int8|bigserial|serial8)$/, 'bigint')
        .replace(/^(int2|smallserial|serial2)$/, 'smallint');

/** False when the cascade edge would create a cycle or a second path. */
const addCascadeEdge = (
    graph: Map<string, Set<string>>,
    from: string,
    to: string
): boolean => {
    const reach = (start: string): Set<string> => {
        const seen = new Set<string>([start]);
        const stack = [start];
        while (stack.length) {
            const node = stack.pop()!;
            graph.get(node)?.forEach((next) => {
                if (!seen.has(next)) {
                    seen.add(next);
                    stack.push(next);
                }
            });
        }
        return seen;
    };
    if (from === to) return false;
    const ancestors = new Set<string>([from]);
    graph.forEach((_targets, node) => {
        if (reach(node).has(from)) ancestors.add(node);
    });
    const descendants = reach(to);
    for (const ancestor of ancestors) {
        const reachable = reach(ancestor);
        for (const descendant of descendants) {
            if (reachable.has(descendant)) return false;
        }
    }
    const targets = graph.get(from) ?? new Set<string>();
    targets.add(to);
    graph.set(from, targets);
    return true;
};

/** `"app".users_seq` -> ['app', 'users_seq'], folding unquoted parts. */
const splitQualifiedName = (raw: string, source: DatabaseType): string[] => {
    const parts: string[] = [];
    const pattern = /"((?:[^"]|"")*)"|`([^`]*)`|\[([^\]]*)\]|([^."`[\]\s]+)/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(raw))) {
        if (match[1] !== undefined) parts.push(match[1].replace(/""/g, '"'));
        else if (match[2] !== undefined) parts.push(match[2]);
        else if (match[3] !== undefined) parts.push(match[3]);
        else {
            const word = match[4];
            parts.push(
                source === DatabaseType.ORACLE ||
                    source === DatabaseType.SNOWFLAKE
                    ? word.toUpperCase()
                    : source === DatabaseType.POSTGRESQL ||
                        source === DatabaseType.COCKROACHDB
                      ? word.toLowerCase()
                      : word
            );
        }
    }
    return parts.length > 0 ? parts : [raw];
};
