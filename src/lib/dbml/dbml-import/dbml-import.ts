import type {
    Check,
    Column,
    Database,
    Enum,
    Ref,
    RefEndpoint,
    Table,
    TokenPosition,
} from '@dbml/parse';
import type { Diagram } from '@/lib/domain/diagram';
import { generateDiagramId, generateId } from '@/lib/utils';
import { adjustTablePositions, type DBTable } from '@/lib/domain/db-table';
import { defaultSchemas } from '@/lib/data/default-schemas';
import {
    parseReferentialAction,
    type Cardinality,
    type DBRelationship,
} from '@/lib/domain/db-relationship';
import type { DBField } from '@/lib/domain/db-field';
import type { DBCheckConstraint } from '@/lib/domain/db-check-constraint';
import { requiresNotNull } from '@/lib/data/data-types/data-types';
import {
    resolveTypeText,
    type ResolvedType,
} from '@/lib/data/data-types/resolve-type-text';
import { defaultTableColor } from '@/lib/colors';
import type { DatabaseType } from '@/lib/domain/database-type';
import { databaseSupportsArrays } from '@/lib/domain/database-capabilities';
import {
    getTableIndexesWithPrimaryKey,
    INDEX_TYPES,
    type DBIndex,
    type IndexType,
} from '@/lib/domain/db-index';
import {
    DBCustomTypeKind,
    type DBCustomType,
} from '@/lib/domain/db-custom-type';
import { validateCheckConstraintWithDetails } from '@/lib/check-constraints/check-constraints-validator';
import { quoteLiteral } from '@/lib/data/sql-export/engine/identifiers';
import { DBMLValidationError } from './dbml-import-error';
import { parseDBML } from './parse-dbml';

export const defaultDBMLDiagramName = 'DBML Import';

export interface DBMLImportResult {
    diagram: Diagram;
    /** What the text has and a diagram has no place for */
    warnings: string[];
    /** Ids of the relationships and indexes whose name is not in the text */
    generatedNames: ReadonlySet<string>;
}

/** DBML reads a name without a schema as one in `public` */
const pathKey = (schema: string | null | undefined, name: string): string =>
    `${schema && schema !== 'public' ? schema : ''}\u0000${name}`;

const resolveSchema = (
    schema: string | null | undefined,
    databaseType: DatabaseType
): string | undefined =>
    !schema || schema === 'public' ? defaultSchemas[databaseType] : schema;

const errorAt = ({ start }: TokenPosition, message: string) =>
    new DBMLValidationError(message, start.line, start.column);

// Types

const ARRAY_BRACKETS = /(\s*\[\d*\])+$/;

const findEnum = (
    schema: string | null,
    name: string,
    enums: Enum[]
): Enum | undefined => {
    const isSame = (type: Enum, ignoreCase: boolean) =>
        ignoreCase
            ? type.name.toLowerCase() === name.toLowerCase()
            : type.name === name;
    const isInSchema = (type: Enum) =>
        pathKey(type.schemaName, '') === pathKey(schema, '');
    return (
        enums.find((type) => isSame(type, false) && isInSchema(type)) ??
        enums.find((type) => isSame(type, false) && !schema) ??
        enums.find(
            (type) => isSame(type, true) && (!schema || isInSchema(type))
        )
    );
};

const resolveColumnType = (
    { type, token, name: columnName }: Column,
    enums: Enum[],
    databaseType: DatabaseType
): ResolvedType & { isArray: boolean; isEnum: boolean } => {
    const isArray = ARRAY_BRACKETS.test(type.type_name);
    const name = type.type_name.replace(ARRAY_BRACKETS, '');
    if (isArray && !databaseSupportsArrays(databaseType)) {
        throw errorAt(
            token,
            `Array types are not supported for ${databaseType} database. Field "${columnName}" has array type "${type.type_name}" which is not allowed.`
        );
    }

    const enumType = findEnum(type.schemaName, name, enums);
    if (enumType) {
        return {
            type: { id: enumType.name, name: enumType.name },
            isArray,
            isEnum: true,
        };
    }

    // An enum without values is only a text
    const text = /^enum$/i.test(name) ? 'varchar' : name;
    const path = type.schemaName ? `${type.schemaName}.${text}` : text;
    return {
        // In quotes, a name the database does not list keeps its case
        ...resolveTypeText(path.replace(/^[^("'`<]+/, '"$&"'), databaseType),
        isArray,
        isEnum: false,
    };
};

// Columns

const TEXT_TYPE = /char|text|string|clob|enum|^set\b/i;
const FUNCTION_CALL = /^(\w+\s*\(\)|current_\w+|localtime\w*|sysdate)$/i;

/** The default as SQL, the way it is kept in a diagram */
const resolveDefault = (
    { dbdefault }: Column,
    isText: boolean,
    databaseType: DatabaseType
): string | undefined => {
    if (!dbdefault) return undefined;
    const value = String(dbdefault.value);
    // Many files have `default: 'now()'` where they mean the function
    if (
        dbdefault.type !== 'string' ||
        (!isText && FUNCTION_CALL.test(value.trim()))
    ) {
        return value.trim() || undefined;
    }
    return quoteLiteral(databaseType, value).replace(/^N(?=')/, '');
};

const toField = (
    column: Column,
    keyColumns: ReadonlySet<string>,
    enums: Enum[],
    databaseType: DatabaseType
): DBField => {
    const { isArray, isEnum, ...type } = resolveColumnType(
        column,
        enums,
        databaseType
    );
    const isKey = keyColumns.has(column.name);
    const defaultValue = resolveDefault(
        column,
        isEnum || TEXT_TYPE.test(type.type.name),
        databaseType
    );
    const comments = column.note?.value;
    return {
        id: generateId(),
        name: column.name,
        ...type,
        nullable: !(
            column.not_null ||
            column.increment ||
            isKey ||
            requiresNotNull(type.type.name)
        ),
        primaryKey: isKey,
        unique: !!column.unique || (isKey && keyColumns.size === 1),
        createdAt: Date.now(),
        ...(column.increment ? { increment: true } : {}),
        ...(isArray ? { isArray: true } : {}),
        ...(comments ? { comments } : {}),
        ...(defaultValue ? { default: defaultValue } : {}),
    };
};

// Tables

const toChecks = (table: Table): DBCheckConstraint[] => {
    const convert = ({ expression, token }: Check, field?: Column) => {
        const { isValid, error } =
            validateCheckConstraintWithDetails(expression);
        if (!isValid) {
            throw errorAt(
                token,
                `Invalid check constraint expression "${expression}"${field ? ` on field "${field.name}"` : ''}: ${error}`
            );
        }
        return { id: generateId(), expression, createdAt: Date.now() };
    };
    return [
        ...table.fields.flatMap((field) =>
            field.checks.map((check) => convert(check, field))
        ),
        ...table.checks.map((check) => convert(check)),
    ];
};

const toIndexes = (
    table: Table,
    fields: DBField[],
    warnings: string[],
    generatedNames: Set<string>
): DBIndex[] => {
    const idByName = new Map(fields.map(({ id, name }) => [name, id]));
    const key = table.indexes.find(({ pk }) => pk);
    const pathOf = ({ columns }: Table['indexes'][number]) =>
        columns.map(({ value }) => value).join('\u0000');
    let keyName = key?.name;

    const indexes = table.indexes.flatMap((index): DBIndex[] => {
        if (index === key) return [];
        const names = index.columns.map(({ value }) => value);
        const expression = index.columns.find(({ type }) => type !== 'column');
        if (expression) {
            warnings.push(
                `Table "${table.name}": the index ${index.name ? `"${index.name}" ` : ''}on the expression ${expression.value} is left out, because indexes in a diagram consist of columns`
            );
            return [];
        }
        const type = INDEX_TYPES.find(
            (known) => known === index.type?.toLowerCase()
        ) as IndexType | undefined;
        // `(a, b) [pk]` followed by `(a, b) [name: 'x']` names the key
        if (
            key &&
            pathOf(index) === pathOf(key) &&
            (!type || type === 'btree')
        ) {
            keyName ??= index.name;
            return [];
        }
        const id = generateId();
        if (!index.name) generatedNames.add(id);
        const comments = index.note?.value;
        return [
            {
                id,
                name: index.name || `idx_${table.name}_${names.join('_')}`,
                fieldIds: names.map((name) => idByName.get(name)!),
                unique: !!index.unique || !!index.pk,
                createdAt: Date.now(),
                ...(type ? { type } : {}),
                ...(comments ? { comments } : {}),
            },
        ];
    });

    // The columns of a longer key are unique together, so one that is unique
    // by itself as well needs an index to say so
    const keyFields = fields.filter(({ primaryKey }) => primaryKey);
    if (keyFields.length > 1) {
        for (const { id: fieldId, name, unique } of keyFields) {
            const isKnown = indexes.some(
                (index) => index.unique && index.fieldIds.join() === fieldId
            );
            if (!unique || isKnown) continue;
            const id = generateId();
            generatedNames.add(id);
            indexes.push({
                id,
                name: `idx_${table.name}_${name}`,
                fieldIds: [fieldId],
                unique: true,
                createdAt: Date.now(),
            });
        }
    }

    // Keeps the name of the key and the order of its columns; without
    // either, the index is derived from the fields
    if (key && (keyName || key.columns.length > 1)) {
        indexes.push({
            id: generateId(),
            name: keyName ?? '',
            fieldIds: key.columns.map(({ value }) => idByName.get(value)!),
            unique: true,
            isPrimaryKey: true,
            createdAt: Date.now(),
        });
    }
    return indexes;
};

const toTable = (
    table: Table,
    order: number,
    enums: Enum[],
    databaseType: DatabaseType,
    warnings: string[],
    generatedNames: Set<string>
): DBTable => {
    const keyColumns = new Set([
        ...table.fields.filter(({ pk }) => pk).map(({ name }) => name),
        ...(table.indexes.find(({ pk }) => pk)?.columns ?? []).map(
            ({ value }) => value
        ),
    ]);
    const fields = table.fields.map((column) =>
        toField(column, keyColumns, enums, databaseType)
    );
    const checkConstraints = toChecks(table);
    const { headerColor } = table;
    const result: DBTable = {
        id: generateId(),
        name: table.name,
        schema: resolveSchema(table.schemaName, databaseType),
        order,
        fields,
        indexes: toIndexes(table, fields, warnings, generatedNames),
        ...(checkConstraints.length > 0 ? { checkConstraints } : {}),
        x: 0,
        y: 0,
        color:
            headerColor && headerColor !== 'none'
                ? headerColor
                : defaultTableColor,
        isView: false,
        createdAt: Date.now(),
        comments: table.note?.value.trimEnd() || undefined,
    };
    return {
        ...result,
        indexes: getTableIndexesWithPrimaryKey({ table: result }),
    };
};

// Relationships

/** `0..1` and `1`, or `*` and `0..*` */
const toCardinality = ({ relation }: RefEndpoint): Cardinality =>
    relation.endsWith('*') ? 'many' : 'one';

/** Some DBML exports number the names: `fk_0_orders_customer_id_fk` */
const NUMBERED_NAME = /^fk_(\d+)_/;

const areNumbered = (refs: Ref[]): boolean => {
    const numbers = refs
        .filter(({ name }) => name)
        .map(({ name }) => Number(name!.match(NUMBERED_NAME)?.[1] ?? NaN));
    return (
        numbers[0] === 0 &&
        numbers.every((n, i) => i === 0 || n > numbers[i - 1])
    );
};

const toRelationships = (
    refs: Ref[],
    findTable: (endpoint: RefEndpoint) => DBTable,
    generatedNames: Set<string>
): DBRelationship[] => {
    const isNumbered = areNumbered(refs);
    const references = refs.map((ref) => {
        const [source, target] = ref.endpoints.map((endpoint) => {
            const table = findTable(endpoint);
            return {
                table,
                fields: endpoint.fieldNames.map(
                    (name) => table.fields.find((field) => field.name === name)!
                ),
                cardinality: toCardinality(endpoint),
            };
        });
        const writtenName = isNumbered
            ? ref.name?.replace(NUMBERED_NAME, '')
            : ref.name;
        return { ref, source, target, writtenName, name: writtenName ?? '' };
    });

    // Rows with the same name between two tables are one composite key, so a
    // name that repeats gets a number. Those in the text are served first.
    const usedNames = new Set<string>();
    const isWritten = ({ writtenName }: (typeof references)[number]) =>
        !!writtenName;
    [
        ...references.filter(isWritten),
        ...references.filter((reference) => !isWritten(reference)),
    ].forEach((reference) => {
        const ends = [reference.source, reference.target];
        const baseName =
            reference.writtenName ||
            ends
                .flatMap(({ table, fields }) => [
                    table.name,
                    ...fields.map(({ name }) => name),
                ])
                .join('_');
        const keyOf = (name: string) =>
            [name, ...ends.map(({ table }) => table.id)].join('\u0000');
        reference.name = baseName;
        for (let n = 2; usedNames.has(keyOf(reference.name)); n++) {
            reference.name = `${baseName}_${n}`;
        }
        usedNames.add(keyOf(reference.name));
    });

    return references.flatMap(({ ref, source, target, writtenName, name }) => {
        const onDelete = parseReferentialAction(ref.onDelete);
        const onUpdate = parseReferentialAction(ref.onUpdate);
        return source.fields.map((sourceField, index) => {
            const id = generateId();
            if (!writtenName) generatedNames.add(id);
            return {
                id,
                name,
                sourceSchema: source.table.schema,
                targetSchema: target.table.schema,
                sourceTableId: source.table.id,
                targetTableId: target.table.id,
                sourceFieldId: sourceField.id,
                targetFieldId: target.fields[index].id,
                sourceCardinality: source.cardinality,
                targetCardinality: target.cardinality,
                ...(onDelete ? { onDelete } : {}),
                ...(onUpdate ? { onUpdate } : {}),
                createdAt: Date.now(),
            };
        });
    });
};

// The diagram

const describeLeftOut = ({
    records,
    notes,
    tableGroups,
}: Database): string[] => {
    const list = (elements: { name: string | null }[]) =>
        elements.map(({ name }) => `"${name ?? ''}"`).join(', ');
    return [
        ...(tableGroups.length > 0
            ? [`Table groups are not imported: ${list(tableGroups)}`]
            : []),
        ...(notes.length > 0
            ? [`Sticky notes are not imported: ${list(notes)}`]
            : []),
        ...(records.length > 0
            ? ['Sample data (records) is not imported']
            : []),
    ];
};

/** Rejects with a DBMLValidationError when the text has an error */
export const importDBML = async (
    dbml: string,
    { databaseType }: { databaseType: DatabaseType }
): Promise<DBMLImportResult> => {
    const database = await parseDBML(dbml);
    const { enums, refs } = database;
    const warnings = describeLeftOut(database);
    const generatedNames = new Set<string>();

    const tables = database.tables.map((table, index) =>
        toTable(table, index, enums, databaseType, warnings, generatedNames)
    );
    const tableByPath = new Map(
        database.tables.map(({ schemaName, name }, index) => [
            pathKey(schemaName, name),
            tables[index],
        ])
    );
    const relationships = toRelationships(
        refs,
        ({ schemaName, tableName }) =>
            tableByPath.get(pathKey(schemaName, tableName))!,
        generatedNames
    );
    const customTypes = enums.map(
        ({ schemaName, name, values }, order): DBCustomType => ({
            id: generateId(),
            schema: resolveSchema(schemaName, databaseType),
            name,
            kind: DBCustomTypeKind.enum,
            values: values.map((value) => value.name),
            order,
        })
    );

    return {
        diagram: {
            id: generateDiagramId(),
            name: defaultDBMLDiagramName,
            databaseType,
            tables: adjustTablePositions({
                tables,
                relationships,
                mode: 'perSchema',
            }),
            relationships,
            customTypes,
            createdAt: new Date(),
            updatedAt: new Date(),
        },
        warnings,
        generatedNames,
    };
};

export const importDBMLToDiagram = async (
    dbml: string,
    options: { databaseType: DatabaseType }
): Promise<Diagram> => (await importDBML(dbml, options)).diagram;
