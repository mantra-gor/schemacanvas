import type { Diagram } from '@/lib/domain/diagram';
import { DatabaseType } from '@/lib/domain/database-type';
import { databaseSupportsArrays } from '@/lib/domain/database-capabilities';
import { compareTables, type DBTable } from '@/lib/domain/db-table';
import type { DBField } from '@/lib/domain/db-field';
import { getTablePrimaryKeyFields, type DBIndex } from '@/lib/domain/db-index';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import {
    DBCustomTypeKind,
    type DBCustomType,
} from '@/lib/domain/db-custom-type';
import { validateCheckConstraint } from '@/lib/check-constraints/check-constraints-validator';
import {
    isBareFunctionName,
    parseDefault,
    repairQuotes,
    unwrapParentheses,
} from '@/lib/data/sql-export/engine/expressions';
import { isPostgresFamily } from '@/lib/data/sql-export/engine/dialects';
import {
    joinTokens,
    tokenizeExpression,
} from '@/lib/data/sql-export/engine/tokenizer';

// Names and text

const escapeControls = (text: string): string =>
    text
        .replace(/\\/g, '\\\\')
        .replace(/\r/g, '\\r')
        .replace(/\n/g, '\\n')
        .replace(/\t/g, '\\t');

const quoteName = (name: string): string =>
    `"${escapeControls(name).replace(/"/g, '\\"')}"`;

const quoteText = (text: string): string =>
    `'${escapeControls(text).replace(/'/g, "\\'")}'`;

/** For names inside `Indexes`, which are only quoted when they must be */
const plainName = (name: string): string =>
    /^[\p{L}_][\p{L}\p{N}_]*$/u.test(name) ? name : quoteName(name);

/**
 * SQL between backticks. It has no escape for a backtick or a line break, so
 * MySQL names lose their backticks. Undefined when that is not possible.
 */
const quoteExpression = (
    sql: string,
    databaseType: DatabaseType
): string | undefined => {
    const text = sql.includes('`')
        ? tokenizeExpression(sql, databaseType)
              ?.map((token) =>
                  token.kind === 'identifier' && token.raw.startsWith('`')
                      ? /^[A-Za-z_]\w*$/.test(token.value)
                          ? token.value
                          : `"${token.value}"`
                      : token.raw
              )
              .join('')
        : sql;
    if (!text || text.includes('`')) return undefined;
    return `\`${text.replace(/\s*[\r\n]+\s*/g, ' ').trim()}\``;
};

/** Whether the parser, which reads JavaScript numbers, keeps the value */
const isExactNumber = (text: string): boolean => {
    const match = text.match(/^(-?)0*(\d+)(?:\.(\d*?)0*)?$/);
    if (!match) return false;
    const [, sign, whole, fraction] = match;
    const value = fraction ? `${whole}.${fraction}` : whole;
    return String(Number(text)) === (value === '0' ? value : sign + value);
};

/** SQL Server stores `((0))` and `(getdate())` for `0` and `getdate()` */
const withoutParentheses = (
    sql: string,
    databaseType: DatabaseType
): string => {
    if (!/^\(.*\)$/s.test(sql)) return sql;
    const tokens = tokenizeExpression(sql, databaseType);
    return tokens ? joinTokens(unwrapParentheses(tokens)).trim() : sql;
};

const writeDefault = (
    sql: string,
    databaseType: DatabaseType
): string | undefined => {
    const text = repairQuotes(sql.trim(), databaseType);
    const value = withoutParentheses(text, databaseType);
    const [token, ...rest] = tokenizeExpression(value, databaseType) ?? [];
    // `N'x'` and `E'x'` say more than their text and stay expressions
    if (
        token?.kind === 'string' &&
        rest.length === 0 &&
        /^['"]/.test(token.raw)
    ) {
        return quoteText(token.value);
    }
    if (/^(true|false|null)$/i.test(value)) return value.toLowerCase();
    if (isExactNumber(value)) return value;

    const parsed = parseDefault(value, databaseType);
    if (parsed.kind === 'none') return undefined;
    // `active` instead of `'active'`
    if (parsed.kind === 'string' && parsed.bare) return quoteText(value);
    return quoteExpression(
        isBareFunctionName(value)
            ? `${value}()`
            : databaseType === DatabaseType.SQL_SERVER
              ? value
              : text,
        databaseType
    );
};

// What DBML can hold

const isBlank = (text: string | null | undefined): boolean => !text?.trim();

/** DBML reads a name without a schema as one in `public` */
const pathKey = (schema: string | null | undefined, name: string): string =>
    `${schema && schema !== 'public' ? schema : ''}\u0000${name}`;

const withUniqueFieldNames = (fields: DBField[]): DBField[] => {
    const taken = new Set(fields.map((field) => field.name));
    if (taken.size === fields.length) return fields;

    const seen = new Set<string>();
    return fields.map((field) => {
        let name = field.name;
        for (let n = 2; seen.has(name) || (n > 2 && taken.has(name)); n++) {
            name = `${field.name}_${n}`;
        }
        seen.add(name);
        return name === field.name ? field : { ...field, name };
    });
};

const prepareTable = (table: DBTable, databaseType: DatabaseType): DBTable => {
    const fields = withUniqueFieldNames(
        table.fields.filter((field) => !isBlank(field.name))
    );
    const fieldIds = new Set(fields.map((field) => field.id));
    const indexes = (table.indexes ?? []).map((index) => ({
        ...index,
        fieldIds: [...new Set(index.fieldIds)].filter((id) => fieldIds.has(id)),
    }));
    // Databases list the index behind the primary key like any other
    const keyIds = getTablePrimaryKeyFields({ fields, indexes })
        .map((field) => field.id)
        .join();
    return {
        ...table,
        fields,
        indexes: indexes.filter(
            (index) =>
                index.fieldIds.length > 0 &&
                (index.isPrimaryKey ||
                    (!!index.type && index.type !== 'btree') ||
                    index.fieldIds.join() !== keyIds)
        ),
        checkConstraints: (table.checkConstraints ?? []).filter(
            ({ expression }) =>
                !isBlank(expression) &&
                validateCheckConstraint(expression) &&
                quoteExpression(expression, databaseType) !== undefined
        ),
    };
};

/**
 * The part of a diagram that DBML can express, its tables in the order of
 * the list in the side panel. Elements keep their ids; a column name that
 * repeats gets a number, because the language has no ids.
 */
export const prepareForDBML = (diagram: Diagram): Diagram => {
    const tableKeys = new Set<string>();
    const tables = (diagram.tables ?? [])
        .filter((table) => !table.isView && !isBlank(table.name))
        .sort(compareTables)
        .map((table) => prepareTable(table, diagram.databaseType))
        .filter((table) => {
            const key = pathKey(table.schema, table.name);
            if (table.fields.length === 0 || tableKeys.has(key)) return false;
            tableKeys.add(key);
            return true;
        });

    const typeKeys = new Set<string>();
    const customTypes = (diagram.customTypes ?? [])
        .filter((type) => type.kind === DBCustomTypeKind.enum)
        .map((type) => ({
            ...type,
            values: [...new Set(type.values ?? [])].filter(
                (value) => value !== ''
            ),
        }))
        .filter((type) => {
            const key = pathKey(type.schema, type.name);
            if (
                isBlank(type.name) ||
                type.values.length === 0 ||
                typeKeys.has(key)
            ) {
                return false;
            }
            typeKeys.add(key);
            return true;
        });

    const fieldIds = new Set(
        tables.flatMap((table) => table.fields.map((field) => field.id))
    );
    const relationships = (diagram.relationships ?? []).filter(
        (relationship) =>
            fieldIds.has(relationship.sourceFieldId) &&
            fieldIds.has(relationship.targetFieldId) &&
            relationship.sourceFieldId !== relationship.targetFieldId
    );

    return { ...diagram, tables, customTypes, relationships };
};

/** What DBML cannot hold, so callers can tell the user */
export const describeDBMLOmissions = (diagram: Diagram): string[] => {
    const prepared = prepareForDBML(diagram);
    const written = new Set(
        [...prepared.tables!, ...prepared.customTypes!].map(({ id }) => id)
    );
    const list = (elements: { schema?: string | null; name: string }[]) =>
        elements
            .map(({ schema, name }) =>
                schema ? `"${schema}.${name}"` : `"${name}"`
            )
            .join(', ');

    const leftOut = (diagram.tables ?? []).filter(({ id }) => !written.has(id));
    const views = leftOut.filter((table) => table.isView);
    const tables = leftOut.filter((table) => !table.isView);
    const isEmpty = (table: DBTable) =>
        table.fields.every((field) => isBlank(field.name));
    const types = (diagram.customTypes ?? []).filter(
        ({ id }) => !written.has(id)
    );
    const composites = types.filter(
        (type) => type.kind === DBCustomTypeKind.composite
    );
    const enums = types.filter((type) => type.kind === DBCustomTypeKind.enum);

    const lines: [string, { schema?: string | null; name: string }[]][] = [
        ['Views are not part of DBML and are left out', views],
        [
            'Composite types are not part of DBML and are left out',
            composites.map(({ name }) => ({ name })),
        ],
        ['Tables without columns are left out', tables.filter(isEmpty)],
        [
            'Tables whose name repeats are left out',
            tables.filter((table) => !isEmpty(table)),
        ],
        ['Enums without values or with a repeated name are left out', enums],
    ];
    return lines
        .filter(([, elements]) => elements.length > 0)
        .map(([text, elements]) => `${text}: ${list(elements)}`);
};

// Types

/** `varchar(80)`, `numeric(10,2)[]` and the like; anything else is quoted */
const PLAIN_TYPE = /^[A-Za-z_]\w*(\((\d+|max)\)|\(\d+,-?\d+\))?(\[\])?$/i;

const findCustomType = (
    field: DBField,
    table: DBTable,
    customTypes: DBCustomType[]
): DBCustomType | undefined => {
    const matches = customTypes.filter((type) => type.name === field.type.name);
    return (
        matches.find((type) => (type.schema ?? '') === (table.schema ?? '')) ??
        matches[0]
    );
};

const writeType = (
    field: DBField,
    table: DBTable,
    customTypes: DBCustomType[],
    databaseType: DatabaseType
): string => {
    // Earlier versions stored every PostgreSQL array this way
    if (field.type.id === 'array' && isPostgresFamily(databaseType)) {
        return 'text[]';
    }
    const array =
        field.isArray && databaseSupportsArrays(databaseType) ? '[]' : '';
    const customType = findCustomType(field, table, customTypes);
    if (customType?.schema && customType.schema !== 'public') {
        return `${quoteName(customType.schema)}.${quoteName(customType.name + array)}`;
    }

    const size =
        field.characterMaximumLength ||
        [field.precision, field.scale]
            .slice(0, field.scale ? 2 : 1)
            .filter((part) => part !== undefined && part !== null)
            .join(',');
    const [, name, modifiers] = field.type.name.match(
        /^(.*?)((?: unsigned| zerofill)*)$/is
    )!;
    const type = `${name}${size ? `(${size})` : ''}${modifiers}${array}`;
    return PLAIN_TYPE.test(type) ? type : quoteName(type);
};

// Relationships

interface Reference {
    name: string;
    left: string;
    right: string;
    symbol: '<' | '-' | '<>';
    settings: string[];
    /** The column with the key, when that can be written in its own line */
    inline?: { fieldId: string; text: string };
}

const tablePath = (table: DBTable): string =>
    table.schema
        ? `${quoteName(table.schema)}.${quoteName(table.name)}`
        : quoteName(table.name);

const columnsPath = (table: DBTable, fields: DBField[]): string => {
    const names = fields.map((field) => quoteName(field.name));
    return names.length === 1
        ? `${tablePath(table)}.${names[0]}`
        : `${tablePath(table)}.(${names.join(', ')})`;
};

/** Rows of one composite key share their name and tables (CONTRACTS.md) */
export const groupReferenceRows = (
    relationships: DBRelationship[]
): DBRelationship[][] => {
    const groups = new Map<string, DBRelationship[]>();
    for (const row of relationships) {
        const key = row.name
            ? [row.name, row.sourceTableId, row.targetTableId].join('\u0000')
            : row.id;
        const group = groups.get(key);
        if (group) group.push(row);
        else groups.set(key, [row]);
    }
    return [...groups.values()];
};

const getReferences = (tables: DBTable[], rows: DBRelationship[]) => {
    const tableById = new Map(tables.map((table) => [table.id, table]));
    const fieldById = new Map(
        tables.flatMap((table) =>
            table.fields.map((field, position) => [
                field.id,
                { field, position },
            ])
        )
    );
    const seen = new Set<string>();

    return groupReferenceRows(rows).flatMap((unordered): Reference[] => {
        // The rows of a key can be stored in any order
        const group = [...unordered].sort(
            (a, b) =>
                fieldById.get(a.sourceFieldId)!.position -
                fieldById.get(b.sourceFieldId)!.position
        );
        const [row] = group;
        const source = {
            table: tableById.get(row.sourceTableId),
            fields: group.map((r) => fieldById.get(r.sourceFieldId)!.field),
            isMany: row.sourceCardinality === 'many',
        };
        const target = {
            table: tableById.get(row.targetTableId),
            fields: group.map((r) => fieldById.get(r.targetFieldId)!.field),
            isMany: row.targetCardinality === 'many',
        };
        if (!source.table || !target.table) return [];

        // `one < many`; there is no need for the mirrored `>`
        const isMirrored = source.isMany && !target.isMany;
        const [left, right] = (
            isMirrored ? [target, source] : [source, target]
        ).map(({ table, fields }) => columnsPath(table!, fields));

        // The language allows one reference between the same columns
        const endpoints = [left, right].sort().join('\u0000');
        if (seen.has(endpoints)) return [];
        seen.add(endpoints);

        const symbol =
            source.isMany !== target.isMany ? '<' : source.isMany ? '<>' : '-';
        const settings = [
            ...(row.onDelete ? [`delete: ${row.onDelete}`] : []),
            ...(row.onUpdate ? [`update: ${row.onUpdate}`] : []),
        ];
        const keyField = (isMirrored ? source : target).fields[0];
        return [
            {
                name: row.name,
                left,
                right,
                symbol,
                settings,
                ...(group.length === 1 && settings.length === 0
                    ? {
                          inline: {
                              fieldId: keyField.id,
                              text: `ref: ${symbol === '<' ? '>' : symbol} ${left}`,
                          },
                      }
                    : {}),
            },
        ];
    });
};

const writeReference = ({
    name,
    left,
    right,
    symbol,
    settings,
}: Reference): string =>
    `Ref${name ? ` ${quoteName(name)}` : ''}:${name ? '' : ' '}${left} ${symbol} ${right}${settings.length > 0 ? ` [${settings.join(', ')}]` : ''}`;

// The text

const withSettings = (settings: (string | false | undefined)[]): string => {
    const present = settings.filter(Boolean);
    return present.length > 0 ? ` [${present.join(', ')}]` : '';
};

const writeIndex = (index: DBIndex, table: DBTable): string => {
    const columns = index.fieldIds.map((id) =>
        plainName(table.fields.find((field) => field.id === id)!.name)
    );
    return `${columns.length === 1 ? columns[0] : `(${columns.join(', ')})`}${withSettings(
        [
            !!index.type && index.type !== 'btree' && `type: ${index.type}`,
            index.unique && 'unique',
            !isBlank(index.name) && `name: ${quoteName(index.name)}`,
            !isBlank(index.comments) && `note: ${quoteText(index.comments!)}`,
        ]
    )}`;
};

const writeTable = (
    table: DBTable,
    {
        databaseType,
        customTypes,
        inlineReferences,
    }: {
        databaseType: DatabaseType;
        customTypes: DBCustomType[];
        inlineReferences: Map<string, string[]>;
    }
): string => {
    const keyFields = getTablePrimaryKeyFields(table);
    const hasInlineKey = keyFields.length === 1;

    const columns = table.fields.map((field) => {
        const isKey = hasInlineKey && field.primaryKey;
        const defaultValue = field.default
            ? writeDefault(field.default, databaseType)
            : undefined;
        return `${quoteName(field.name)} ${writeType(field, table, customTypes, databaseType)}${withSettings(
            [
                isKey ? 'pk' : field.unique && !field.primaryKey && 'unique',
                !field.nullable && 'not null',
                !!field.increment && 'increment',
                defaultValue !== undefined && `default: ${defaultValue}`,
                !isBlank(field.comments) &&
                    `note: ${quoteText(field.comments!)}`,
                ...(inlineReferences.get(field.id) ?? []),
            ]
        )}`;
    });

    const keyName = table.indexes.find((index) => index.isPrimaryKey)?.name;
    const indexes = [
        ...(keyFields.length > 1
            ? [
                  `(${keyFields.map((field) => plainName(field.name)).join(', ')})${withSettings(
                      [
                          'pk',
                          !isBlank(keyName) && `name: ${quoteName(keyName!)}`,
                      ]
                  )}`,
              ]
            : []),
        ...table.indexes
            .filter((index) => !index.isPrimaryKey)
            .map((index) => writeIndex(index, table)),
    ];
    const checks = (table.checkConstraints ?? []).map(
        ({ expression }) => quoteExpression(expression, databaseType)!
    );

    const block = (name: string, lines: string[]) =>
        lines.length > 0
            ? [`  ${name} {\n${lines.map((l) => `    ${l}`).join('\n')}\n  }`]
            : [];
    const body = [
        columns.map((line) => `  ${line}`).join('\n'),
        ...block('Indexes', indexes),
        ...block('checks', checks),
        ...(isBlank(table.comments)
            ? []
            : [`  Note: ${quoteText(table.comments!)}`]),
    ];
    return `Table ${tablePath(table)} {\n${body.join('\n\n')}\n}`;
};

const writeEnum = (type: DBCustomType): string => {
    const path = type.schema
        ? `${quoteName(type.schema)}.${quoteName(type.name)}`
        : quoteName(type.name);
    const values = type.values!.map((value) => `    ${quoteName(value)}`);
    return `Enum ${path} {\n${values.join('\n')}\n}`;
};

/** Writes what `prepareForDBML` returned */
export const writeDBML = (
    {
        tables = [],
        customTypes = [],
        relationships = [],
        databaseType,
    }: Diagram,
    { inline }: { inline: boolean }
): string => {
    const references = getReferences(tables, relationships);
    const inlineReferences = new Map<string, string[]>();
    if (inline) {
        for (const { inline: own } of references) {
            if (!own) continue;
            inlineReferences.set(own.fieldId, [
                ...(inlineReferences.get(own.fieldId) ?? []),
                own.text,
            ]);
        }
    }

    const blocks = [
        ...customTypes.map(writeEnum),
        ...tables.map((table) =>
            writeTable(table, { databaseType, customTypes, inlineReferences })
        ),
        ...references
            .filter((reference) => !inline || !reference.inline)
            .map(writeReference),
    ];
    return `${blocks.join('\n\n')}\n`;
};
