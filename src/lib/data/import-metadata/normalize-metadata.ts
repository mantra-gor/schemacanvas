/**
 * The metadata queries run on many engines and clients, which disagree on how
 * to print JSON: booleans as "true" or 1, numbers as strings, nothing as an
 * empty text, nested lists as text. Results of older queries also describe
 * the same things in other ways. This brings any of them to the shape of
 * DatabaseMetadata; what cannot be used is left for its schema to report.
 */

type JSONRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is JSONRecord =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const toBoolean = (value: unknown): unknown => {
    if (typeof value === 'number') return value !== 0;
    if (typeof value === 'string') {
        const lower = value.trim().toLowerCase();
        if (['true', 't', 'yes', 'y', '1'].includes(lower)) return true;
        if (['false', 'f', 'no', 'n', '0', ''].includes(lower)) return false;
    }
    return value;
};

const toNumber = (value: unknown): unknown => {
    if (typeof value === 'string' && value.trim() !== '') {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) return parsed;
    }
    return value;
};

const toText = (value: unknown): unknown =>
    typeof value === 'number' || typeof value === 'boolean'
        ? String(value)
        : value;

/** Nothing is an empty text in some results */
const toOptionalText = (value: unknown): unknown =>
    value === '' ? undefined : toText(value);

/** Engines that build JSON from JSON may return the inner one as text */
const parseNested = (value: unknown): unknown => {
    if (typeof value !== 'string' || !/^\s*[[{]/.test(value)) return value;
    try {
        return JSON.parse(value);
    } catch {
        return value;
    }
};

const mapRecords = (
    value: unknown,
    normalize: (record: JSONRecord, index: number) => JSONRecord
): unknown => {
    const list = parseNested(value) ?? [];
    if (!Array.isArray(list)) return list;
    return list
        .map(parseNested)
        .filter((item) => item !== null)
        .map((item, index) =>
            isRecord(item)
                ? // Databases without schemas may leave it out
                  { ...normalize(item, index), schema: item.schema ?? '' }
                : item
        );
};

const recordsIn = (value: unknown): JSONRecord[] =>
    Array.isArray(value) ? value.filter(isRecord) : [];

/** Older results give the size of a type, and that it is an array, apart */
const normalizeType = (column: JSONRecord): unknown => {
    const { type } = column;
    if (typeof type !== 'string') return type;
    const length = toNumber(column.character_maximum_length);
    const precision = parseNested(column.precision);
    let size = '';
    if (/char|binary|^bit\b|^raw$|^string$|^bytes$/i.test(type)) {
        if (typeof length === 'number') {
            size = length < 0 ? 'max' : String(length);
        }
    } else if (isRecord(precision)) {
        size = [precision.precision, precision.scale]
            .map(toNumber)
            .filter((part) => typeof part === 'number')
            .join(',');
    }
    const isArray = toBoolean(column.is_array) === true && !/\]$/.test(type);
    return `${type}${size && !type.includes('(') ? `(${size})` : ''}${isArray ? '[]' : ''}`;
};

const normalizeColumn = (column: JSONRecord, index: number): JSONRecord => ({
    ...column,
    type: normalizeType(column),
    ordinal_position: toNumber(column.ordinal_position) ?? index,
    nullable: toBoolean(column.nullable ?? true),
    // An empty text is a real default where `extra` tells them apart
    default:
        column.extra === undefined
            ? toOptionalText(column.default)
            : toText(column.default),
    extra: column.extra === undefined ? undefined : (column.extra ?? ''),
    collation: toOptionalText(column.collation),
    comment: toOptionalText(column.comment),
    is_identity: toBoolean(column.is_identity),
    is_generated: toBoolean(column.is_generated),
});

/** `(a, "b c")` -> ['a', 'b c'] */
const splitColumnList = (list: string): string[] =>
    list
        .split(',')
        .map((name) => name.trim().replace(/^["`[]|["`\]]$/g, ''))
        .filter(Boolean);

/**
 * Older queries join the column lists of a composite key with themselves, so
 * two columns give four rows. Keeps the pairs at matching positions.
 */
const pairForeignKeyColumns = (foreignKeys: JSONRecord[]): JSONRecord[] => {
    const groups = new Map<string, JSONRecord[]>();
    foreignKeys.forEach((foreignKey) => {
        const key = [
            foreignKey.schema,
            foreignKey.table,
            foreignKey.foreign_key_name,
        ].join('\u0000');
        groups.set(key, [...(groups.get(key) ?? []), foreignKey]);
    });

    return [...groups.values()].flatMap((rows) => {
        const definition = String(rows[0].fk_def ?? '').match(
            /FOREIGN\s+KEY\s*\(([^)]*)\)\s*REFERENCES\s+[^(]*\(([^)]*)\)/i
        );
        const columns = splitColumnList(definition?.[1] ?? '');
        const referenced = splitColumnList(definition?.[2] ?? '');
        const isJoined =
            columns.length > 1 &&
            columns.length === referenced.length &&
            rows.length === columns.length ** 2;
        if (!isJoined) return rows;
        return columns.flatMap((column, position) => {
            const row = rows.find(
                (candidate) =>
                    candidate.column === column &&
                    candidate.reference_column === referenced[position]
            );
            return row ? [{ ...row, position }] : [];
        });
    });
};

/** Some queries print a composite primary key as one column "a,b" */
const splitPrimaryKey = (
    primaryKey: JSONRecord,
    columns: JSONRecord[]
): JSONRecord[] => {
    const name = String(primaryKey.column ?? '');
    const exists =
        !name.includes(',') ||
        columns.some(
            (column) =>
                column.table === primaryKey.table &&
                column.schema === primaryKey.schema &&
                column.name === name
        );
    if (exists) return [primaryKey];
    return splitColumnList(name).map((column, position) => ({
        ...primaryKey,
        column,
        position,
    }));
};

/** The text of a view definition, which older queries encode as Base64 */
const decodeDefinition = (value: unknown): unknown => {
    if (typeof value !== 'string' || !/^[\w+/\r\n]{8,}=*\s*$/.test(value)) {
        return value;
    }
    try {
        const binary = atob(value.replace(/\s/g, ''));
        const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
        // SQL Server stores its text in UTF-16
        const encoding = bytes[1] === 0 ? 'utf-16le' : 'utf-8';
        return new TextDecoder(encoding).decode(bytes);
    } catch {
        return value;
    }
};

const normalizeView = (view: JSONRecord): JSONRecord => {
    const definition = decodeDefinition(toOptionalText(view.view_definition));
    return {
        ...view,
        view_definition: definition,
        comment: toOptionalText(view.comment),
        sql: toOptionalText(view.sql),
        materialized: toBoolean(
            view.materialized ??
                (typeof definition === 'string' &&
                    /^\s*create\s+(or\s+replace\s+)?materialized\b/i.test(
                        definition
                    ))
        ),
        sources: view.sources
            ? mapRecords(view.sources, (source) => source)
            : undefined,
    };
};

const keyOf = (schema: unknown, name: unknown) =>
    `${schema ?? ''}\u0000${name}`;

/** Many catalogs list views among the tables; here they are only views */
const separateViews = (
    tables: JSONRecord[],
    views: JSONRecord[]
): { tables: JSONRecord[]; views: JSONRecord[] } => {
    const known = new Map(
        views.map((view) => [keyOf(view.schema, view.view_name), view])
    );
    const onlyTables = tables.filter((table) => {
        const key = keyOf(table.schema, table.table);
        const view = known.get(key);
        const type = String(table.type ?? '');
        if (!view && !/\bview\b/i.test(type)) return true;
        const isMaterialized = /\bmaterialized\b/i.test(type);
        known.set(key, {
            schema: table.schema,
            view_name: table.table,
            ...view,
            materialized: view?.materialized || isMaterialized,
            comment: view?.comment ?? table.comment,
            sql: view?.sql ?? table.sql,
        });
        return false;
    });
    return { tables: onlyTables, views: [...known.values()] };
};

export const normalizeDatabaseMetadata = (input: unknown): unknown => {
    // Without tables it is no metadata at all
    if (!isRecord(input) || input.tables === undefined) return input;

    const columns = mapRecords(input.columns, normalizeColumn);
    const lists = {
        tables: mapRecords(input.tables, (table) => ({
            ...table,
            type: toOptionalText(table.type) ?? undefined,
            comment: toOptionalText(table.comment),
            sql: toOptionalText(table.sql),
        })),
        views: mapRecords(input.views, normalizeView),
    };
    const foreignKeys = mapRecords(input.fk_info, (foreignKey, index) => ({
        ...foreignKey,
        reference_column: toOptionalText(foreignKey.reference_column),
        fk_def: toOptionalText(foreignKey.fk_def),
        position: toNumber(foreignKey.position) ?? index,
    }));
    const primaryKeys = mapRecords(input.pk_info, (primaryKey, index) => ({
        ...primaryKey,
        name: toOptionalText(primaryKey.name),
        position: toNumber(primaryKey.position) ?? index,
    }));

    return {
        database_name: toText(input.database_name) ?? '',
        columns,
        ...(Array.isArray(lists.tables) && Array.isArray(lists.views)
            ? separateViews(lists.tables, lists.views)
            : lists),
        fk_info: Array.isArray(foreignKeys)
            ? pairForeignKeyColumns(foreignKeys)
            : foreignKeys,
        pk_info: Array.isArray(primaryKeys)
            ? primaryKeys.flatMap((primaryKey) =>
                  splitPrimaryKey(primaryKey, recordsIn(columns))
              )
            : primaryKeys,
        indexes: mapRecords(input.indexes, (index, order) => ({
            ...index,
            column: toOptionalText(index.column),
            column_position: toNumber(index.column_position) ?? order,
            unique: toBoolean(index.unique ?? false),
            index_type: toOptionalText(index.index_type),
            is_partial: toBoolean(index.is_partial),
        })),
        check_constraints: mapRecords(
            input.check_constraints,
            (constraint) => constraint
        ),
        custom_types: mapRecords(input.custom_types, (type) => ({
            ...type,
            values: parseNested(type.values),
            fields: parseNested(type.fields),
            nullable: toBoolean(type.nullable),
            has_check: toBoolean(type.has_check),
        })),
    };
};
