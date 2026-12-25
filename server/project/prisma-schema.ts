// Writes the tables of a Prisma schema as SQL, with the names and types that
// `prisma migrate` would choose. The import then reads them like any script.

type Provider = 'postgresql' | 'cockroachdb' | 'mysql' | 'sqlite' | 'sqlserver';

interface Attribute {
    name: string;
    /** The key is empty for an argument without a name */
    args: { key: string; value: string }[];
}

interface Field {
    name: string;
    type: string;
    /** Of Unsupported("...") */
    rawType?: string;
    isList: boolean;
    isOptional: boolean;
    attributes: Attribute[];
}

interface Block {
    kind: string;
    name: string;
    /** One for each line, or for several that a bracket holds together */
    statements: string[];
}

interface Model {
    name: string;
    fields: Field[];
    attributes: Attribute[];
}

interface EnumType {
    name: string;
    dbName: string;
    schema?: string;
    /** From the name in the schema to the one in the database */
    values: Map<string, string>;
}

const OPENING = '([{';
const CLOSING = ')]}';

/** The end of the text in quotes that starts at the given place */
const endOfString = (text: string, start: number): number => {
    let end = start + 1;
    while (end < text.length && text[end] !== '"') {
        end += text[end] === '\\' ? 2 : 1;
    }
    return end + 1;
};

/** Cuts the text at a character, but not inside brackets or quotes. */
const splitAt = (text: string, separator: string): string[] => {
    const parts: string[] = [];
    let part = '';
    let depth = 0;
    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (char === '"') {
            const end = endOfString(text, i);
            part += text.slice(i, end);
            i = end - 1;
        } else if (char === separator && depth === 0) {
            parts.push(part);
            part = '';
        } else {
            if (OPENING.includes(char)) depth++;
            if (CLOSING.includes(char)) depth--;
            part += char;
        }
    }
    return [...parts, part].map((part) => part.trim()).filter(Boolean);
};

const withoutComments = (text: string): string => {
    let result = '';
    for (let i = 0; i < text.length; i++) {
        if (text[i] === '"') {
            const end = endOfString(text, i);
            result += text.slice(i, end);
            i = end - 1;
        } else if (text.startsWith('//', i)) {
            const end = text.indexOf('\n', i);
            i = (end < 0 ? text.length : end) - 1;
        } else if (text.startsWith('/*', i)) {
            const end = text.indexOf('*/', i + 2);
            i = (end < 0 ? text.length : end + 2) - 1;
        } else {
            result += text[i];
        }
    }
    return result;
};

const readBlocks = (schema: string): Block[] => {
    const text = withoutComments(schema);
    const blocks: Block[] = [];
    const start = /^[^\S\n]*(\w+)[^\S\n]+(\w+)\s*\{/gm;
    for (let match = start.exec(text); match; match = start.exec(text)) {
        let end = start.lastIndex;
        for (let depth = 1; end < text.length; end++) {
            if (text[end] === '"') {
                end = endOfString(text, end) - 1;
            } else if (text[end] === '{') {
                depth++;
            } else if (text[end] === '}' && --depth === 0) {
                break;
            }
        }
        blocks.push({
            kind: match[1],
            name: match[2],
            statements: splitAt(text.slice(start.lastIndex, end), '\n'),
        });
        start.lastIndex = end;
    }
    return blocks;
};

const unquote = (value: string): string => {
    try {
        return JSON.parse(value);
    } catch {
        return value.replace(/^"|"$/g, '');
    }
};

const readAttributes = (text: string): Attribute[] => {
    const attributes: Attribute[] = [];
    const start = /@{1,2}([\w.]+)\s*(\()?/g;
    for (let match = start.exec(text); match; match = start.exec(text)) {
        const args: Attribute['args'] = [];
        if (match[2]) {
            let end = start.lastIndex;
            for (let depth = 1; end < text.length; end++) {
                if (text[end] === '"') {
                    end = endOfString(text, end) - 1;
                } else if (OPENING.includes(text[end])) {
                    depth++;
                } else if (CLOSING.includes(text[end]) && --depth === 0) {
                    break;
                }
            }
            for (const arg of splitAt(text.slice(start.lastIndex, end), ',')) {
                const named = /^(\w+)\s*:\s*([^]+)$/.exec(arg);
                args.push(
                    named
                        ? { key: named[1], value: named[2] }
                        : { key: '', value: arg }
                );
            }
            start.lastIndex = end;
        }
        attributes.push({ name: match[1], args });
    }
    return attributes;
};

const readField = (statement: string): Field | undefined => {
    const match =
        /^(\w+)\s+(?:Unsupported\(("(?:[^"\\]|\\.)*")\)|(\w+))(\[\])?(\?)?([^]*)$/.exec(
            statement
        );
    if (!match) return undefined;
    const [, name, rawType, type = '', list, optional, rest] = match;
    return {
        name,
        type,
        rawType: rawType && unquote(rawType),
        isList: !!list,
        isOptional: !!optional,
        attributes: readAttributes(rest),
    };
};

const find = (attributes: Attribute[], name: string) =>
    attributes.find((attribute) => attribute.name === name);

/** An argument by its name, or the first one that has none */
const argument = (
    attribute: Attribute | undefined,
    ...keys: string[]
): string | undefined =>
    attribute?.args.find(({ key }) => keys.includes(key))?.value;

const textArgument = (
    attribute: Attribute | undefined,
    ...keys: string[]
): string | undefined => {
    const value = argument(attribute, ...keys);
    return value?.startsWith('"') ? unquote(value) : undefined;
};

/** The names in [id, email(sort: Desc)] */
const namesIn = (list = ''): string[] =>
    splitAt(list.replace(/^\[|\]$/g, ''), ',').map(
        (item) => /^\w+/.exec(item)?.[0] ?? item
    );

const TYPES: Record<string, Record<Provider, string>> = {
    String: {
        postgresql: 'TEXT',
        cockroachdb: 'STRING',
        mysql: 'VARCHAR(191)',
        sqlite: 'TEXT',
        sqlserver: 'NVARCHAR(1000)',
    },
    Boolean: {
        postgresql: 'BOOLEAN',
        cockroachdb: 'BOOL',
        mysql: 'BOOLEAN',
        sqlite: 'BOOLEAN',
        sqlserver: 'BIT',
    },
    Int: {
        postgresql: 'INTEGER',
        cockroachdb: 'INT4',
        mysql: 'INTEGER',
        sqlite: 'INTEGER',
        sqlserver: 'INT',
    },
    BigInt: {
        postgresql: 'BIGINT',
        cockroachdb: 'INT8',
        mysql: 'BIGINT',
        sqlite: 'BIGINT',
        sqlserver: 'BIGINT',
    },
    Float: {
        postgresql: 'DOUBLE PRECISION',
        cockroachdb: 'FLOAT8',
        mysql: 'DOUBLE',
        sqlite: 'REAL',
        sqlserver: 'FLOAT(53)',
    },
    Decimal: {
        postgresql: 'DECIMAL(65,30)',
        cockroachdb: 'DECIMAL(65,30)',
        mysql: 'DECIMAL(65,30)',
        sqlite: 'DECIMAL',
        sqlserver: 'DECIMAL(32,16)',
    },
    DateTime: {
        postgresql: 'TIMESTAMP(3)',
        cockroachdb: 'TIMESTAMP(3)',
        mysql: 'DATETIME(3)',
        sqlite: 'DATETIME',
        sqlserver: 'DATETIME2',
    },
    Json: {
        postgresql: 'JSONB',
        cockroachdb: 'JSONB',
        mysql: 'JSON',
        sqlite: 'JSONB',
        sqlserver: 'NVARCHAR(MAX)',
    },
    Bytes: {
        postgresql: 'BYTEA',
        cockroachdb: 'BYTES',
        mysql: 'LONGBLOB',
        sqlite: 'BLOB',
        sqlserver: 'VARBINARY(MAX)',
    },
};

const SERIALS: Record<string, string> = {
    SMALLINT: 'SMALLSERIAL',
    INTEGER: 'SERIAL',
    BIGINT: 'BIGSERIAL',
};

const ACTIONS: Record<string, string> = {
    Cascade: 'CASCADE',
    Restrict: 'RESTRICT',
    NoAction: 'NO ACTION',
    SetNull: 'SET NULL',
    SetDefault: 'SET DEFAULT',
};

export const prismaProviderOf = (schema: string): string | undefined => {
    const datasource = readBlocks(schema).find(
        ({ kind }) => kind === 'datasource'
    );
    return datasource?.statements
        .map((line) => /^provider\s*=\s*"(\w+)"/.exec(line)?.[1])
        .find(Boolean);
};

class SQLWriter {
    private readonly models = new Map<string, Model>();
    private readonly enums = new Map<string, EnumType>();

    constructor(
        blocks: Block[],
        private readonly provider: Provider
    ) {
        for (const { kind, name, statements } of blocks) {
            const own = statements.filter((line) => line.startsWith('@@'));
            const others = statements.filter((line) => !line.startsWith('@@'));
            const attributes = own.flatMap(readAttributes);
            if (kind === 'model') {
                this.models.set(name, {
                    name,
                    attributes,
                    fields: others
                        .map(readField)
                        .filter((field) => field !== undefined),
                });
            } else if (kind === 'enum') {
                this.enums.set(name, {
                    name,
                    dbName: textArgument(find(attributes, 'map'), '') ?? name,
                    schema: textArgument(find(attributes, 'schema'), ''),
                    values: new Map(
                        others.map((line) => {
                            const [value] = line.split(/\s/, 1);
                            const mapped = find(readAttributes(line), 'map');
                            return [value, textArgument(mapped, '') ?? value];
                        })
                    ),
                });
            }
        }
    }

    write(): string {
        return [
            ...(this.hasEnumTypes ? [...this.enums.values()] : []).map(
                (type) =>
                    `CREATE TYPE ${this.path(type.schema, type.dbName)} AS ENUM (${this.valuesOf(type)});\n`
            ),
            ...[...this.models.values()].map((model) => this.table(model)),
            ...this.joinTables(),
        ].join('\n');
    }

    private get hasEnumTypes(): boolean {
        return ['postgresql', 'cockroachdb'].includes(this.provider);
    }

    private quote(name: string): string {
        switch (this.provider) {
            case 'mysql':
                return `\`${name.replaceAll('`', '``')}\``;
            case 'sqlserver':
                return `[${name.replaceAll(']', ']]')}]`;
            default:
                return `"${name.replaceAll('"', '""')}"`;
        }
    }

    private path(schema: string | undefined, name: string): string {
        return schema
            ? `${this.quote(schema)}.${this.quote(name)}`
            : this.quote(name);
    }

    private text(value: string): string {
        return `'${value.replaceAll("'", "''")}'`;
    }

    private valuesOf({ values }: EnumType): string {
        return [...values.values()].map((value) => this.text(value)).join(', ');
    }

    private nameOf({ name, attributes }: Model): string {
        return textArgument(find(attributes, 'map'), '', 'name') ?? name;
    }

    private pathOf(model: Model): string {
        return this.path(
            textArgument(find(model.attributes, 'schema'), ''),
            this.nameOf(model)
        );
    }

    private columnName({ name, attributes }: Field): string {
        return textArgument(find(attributes, 'map'), '', 'name') ?? name;
    }

    private columnsOf(model: Model, fieldNames: string[]): string[] {
        return fieldNames.map((name) => {
            const field = model.fields.find((field) => field.name === name);
            return field ? this.columnName(field) : name;
        });
    }

    private list(columns: string[]): string {
        return `(${columns.map((column) => this.quote(column)).join(', ')})`;
    }

    private isAutoincrement({ attributes }: Field): boolean {
        return /^(autoincrement|sequence)\(/.test(
            argument(find(attributes, 'default'), '', 'value') ?? ''
        );
    }

    private typeOf(field: Field): string {
        const native = field.attributes.find(({ name }) =>
            name.startsWith('db.')
        );
        const enumType = this.enums.get(field.type);
        let type: string;
        if (field.rawType) {
            type = field.rawType;
        } else if (native) {
            const args = native.args.map(({ value }) => value).join(',');
            const name = native.name.slice('db.'.length);
            const unsigned = /^Unsigned(\w+)/.exec(name)?.[1];
            const sqlName =
                name === 'DoublePrecision'
                    ? 'DOUBLE PRECISION'
                    : (unsigned ?? name).toUpperCase();
            type = `${sqlName}${args ? `(${args.toUpperCase()})` : ''}${unsigned ? ' UNSIGNED' : ''}`;
        } else if (enumType) {
            type = this.hasEnumTypes
                ? this.path(enumType.schema, enumType.dbName)
                : this.provider === 'mysql'
                  ? `ENUM(${this.valuesOf(enumType)})`
                  : TYPES.String[this.provider];
        } else {
            type = TYPES[field.type]?.[this.provider] ?? field.type;
        }
        if (this.provider === 'postgresql' && this.isAutoincrement(field)) {
            type = SERIALS[type] ?? type;
        }
        return field.isList ? `${type}[]` : type;
    }

    private literal(field: Field, value: string): string | undefined {
        const generated = /^dbgenerated\(\s*("[^]*")\s*\)$/.exec(value)?.[1];
        if (generated) return unquote(generated);
        if (value === 'now()') {
            return this.provider === 'mysql'
                ? `CURRENT_TIMESTAMP${/\(\d\)$/.exec(this.typeOf(field))?.[0] ?? ''}`
                : 'CURRENT_TIMESTAMP';
        }
        // Such as uuid() and cuid(), which Prisma fills in and not the database
        if (/^\w+\(/.test(value)) return undefined;
        if (value.startsWith('"')) return this.text(unquote(value));
        if (/^(true|false)$/.test(value)) {
            return this.provider === 'sqlserver'
                ? String(Number(value === 'true'))
                : value;
        }
        if (/^-?[\d.]+$/.test(value)) return value;
        const enumValue = this.enums.get(field.type)?.values.get(value);
        return enumValue === undefined ? undefined : this.text(enumValue);
    }

    private defaultOf(field: Field): string | undefined {
        const value = argument(find(field.attributes, 'default'), '', 'value');
        if (value === undefined) return undefined;
        if (!value.startsWith('[')) return this.literal(field, value);
        const items = splitAt(value.slice(1, -1), ',').map((item) =>
            this.literal(field, item)
        );
        return `ARRAY[${items.join(', ')}]::${this.typeOf(field)}`;
    }

    private column(field: Field, isPrimaryKey: boolean): string {
        const parts = [this.quote(this.columnName(field)), this.typeOf(field)];
        if (!field.isOptional && !field.isList) parts.push('NOT NULL');
        if (this.isAutoincrement(field)) {
            if (this.provider === 'mysql') parts.push('AUTO_INCREMENT');
            if (this.provider === 'cockroachdb') {
                parts.push(
                    field.type === 'BigInt'
                        ? 'DEFAULT unique_rowid()'
                        : 'GENERATED BY DEFAULT AS IDENTITY'
                );
            }
            if (this.provider === 'sqlserver') parts.push('IDENTITY(1,1)');
            // SQLite wants both in the column
            if (this.provider === 'sqlite' && isPrimaryKey) {
                parts.push('PRIMARY KEY AUTOINCREMENT');
            }
        } else {
            const value = this.defaultOf(field);
            if (value !== undefined) parts.push(`DEFAULT ${value}`);
        }
        return parts.join(' ');
    }

    private foreignKey(model: Model, field: Field): string | undefined {
        const target = this.models.get(field.type);
        const relation = find(field.attributes, 'relation');
        const fields = argument(relation, 'fields');
        if (!target || !fields) return undefined;

        const names = namesIn(fields);
        const columns = this.columnsOf(model, names);
        const isOptional = names.some(
            (name) =>
                model.fields.find((field) => field.name === name)?.isOptional
        );
        const onDelete = argument(relation, 'onDelete');
        const onUpdate = argument(relation, 'onUpdate');
        const name =
            textArgument(relation, 'map') ??
            `${[this.nameOf(model), ...columns].join('_')}_fkey`;
        return [
            `CONSTRAINT ${this.quote(name)} FOREIGN KEY ${this.list(columns)}`,
            `REFERENCES ${this.pathOf(target)} ${this.list(this.columnsOf(target, namesIn(argument(relation, 'references'))))}`,
            `ON DELETE ${ACTIONS[onDelete ?? ''] ?? (isOptional ? 'SET NULL' : this.provider === 'sqlserver' ? 'NO ACTION' : 'RESTRICT')}`,
            `ON UPDATE ${ACTIONS[onUpdate ?? ''] ?? 'CASCADE'}`,
        ].join(' ');
    }

    private primaryKey(columns: string[], name: string): string {
        // The others have no names for them, or none that Prisma uses
        const hasName = !['mysql', 'sqlite'].includes(this.provider);
        return `${hasName ? `CONSTRAINT ${this.quote(name)} ` : ''}PRIMARY KEY ${this.list(columns)}`;
    }

    private table(model: Model): string {
        const tableName = this.nameOf(model);
        const columns = model.fields.filter(
            ({ type }) => !this.models.has(type)
        );
        const idField = columns.find(({ attributes }) =>
            find(attributes, 'id')
        );
        const idList = find(model.attributes, 'id');
        const idColumns = idField
            ? [this.columnName(idField)]
            : this.columnsOf(model, namesIn(argument(idList, '', 'fields')));
        const isInColumn =
            this.provider === 'sqlite' &&
            !!idField &&
            this.isAutoincrement(idField);
        const constraintName = textArgument(
            idField ? find(idField.attributes, 'id') : idList,
            'map'
        );

        const lines = [
            ...columns.map((field) => this.column(field, field === idField)),
            ...(idColumns.length > 0 && !isInColumn
                ? [
                      this.primaryKey(
                          idColumns,
                          constraintName ?? `${tableName}_pkey`
                      ),
                  ]
                : []),
            ...model.fields
                .map((field) => this.foreignKey(model, field))
                .filter(Boolean),
        ];

        const index = (
            columns: string[],
            attribute: Attribute,
            isUnique: boolean
        ) => {
            const kind = isUnique
                ? 'UNIQUE '
                : attribute.name === 'fulltext'
                  ? 'FULLTEXT '
                  : '';
            const name =
                textArgument(attribute, 'map') ??
                `${[tableName, ...columns].join('_')}_${isUnique ? 'key' : 'idx'}`;
            const method = argument(attribute, 'type');
            const using =
                this.provider === 'postgresql' && method
                    ? ` USING ${method.toLowerCase()}`
                    : '';
            return `CREATE ${kind}INDEX ${this.quote(name)} ON ${this.pathOf(model)}${using} ${this.list(columns)};`;
        };
        const indexes = [
            ...columns.flatMap((field) => {
                const unique = find(field.attributes, 'unique');
                return unique
                    ? [index([this.columnName(field)], unique, true)]
                    : [];
            }),
            ...model.attributes
                .filter(({ name }) =>
                    ['unique', 'index', 'fulltext'].includes(name)
                )
                .map((attribute) =>
                    index(
                        this.columnsOf(
                            model,
                            namesIn(argument(attribute, '', 'fields'))
                        ),
                        attribute,
                        attribute.name === 'unique'
                    )
                ),
        ];

        return [
            `CREATE TABLE ${this.pathOf(model)} (`,
            lines.map((line) => `    ${line}`).join(',\n'),
            ');',
            ...indexes,
            '',
        ].join('\n');
    }

    /**
     * Two models that have lists of each other are connected by a table that
     * is not in the schema.
     */
    private joinTables(): string[] {
        const relationName = ({ attributes }: Field) =>
            textArgument(find(attributes, 'relation'), '', 'name');
        const tables = new Map<string, string>();
        for (const model of this.models.values()) {
            for (const field of model.fields) {
                const other = this.models.get(field.type);
                if (!other || !field.isList) continue;
                const name = relationName(field);
                const isMutual = other.fields.some(
                    (back) =>
                        back !== field &&
                        back.isList &&
                        back.type === model.name &&
                        relationName(back) === name
                );
                if (!isMutual) continue;

                const [a, b] = [model, other].sort((a, b) =>
                    a.name < b.name ? -1 : 1
                );
                const table = `_${name ?? `${a.name}To${b.name}`}`;
                tables.set(table, this.joinTable(table, a, b));
            }
        }
        return [...tables.values()];
    }

    private joinTable(name: string, a: Model, b: Model): string {
        const sides = [a, b].map((model, index) => {
            // Prisma allows such lists only for models with one id field
            const id =
                model.fields.find(({ attributes }) => find(attributes, 'id')) ??
                model.fields[0];
            const column = 'AB'[index];
            // It holds the numbers of the other table and does not count
            const attributes = id.attributes.filter(
                ({ name }) => name !== 'default'
            );
            return {
                column: `${this.quote(column)} ${this.typeOf({ ...id, attributes })} NOT NULL`,
                key: `CONSTRAINT ${this.quote(`${name}_${column}_fkey`)} FOREIGN KEY ${this.list([column])} REFERENCES ${this.pathOf(model)} ${this.list([this.columnName(id)])} ON DELETE CASCADE ON UPDATE CASCADE`,
            };
        });
        const path = this.path(
            textArgument(find(a.attributes, 'schema'), ''),
            name
        );
        const hasKey = this.provider === 'postgresql';
        const lines = [
            ...sides.map(({ column }) => column),
            ...(hasKey ? [this.primaryKey(['A', 'B'], `${name}_AB_pkey`)] : []),
            ...sides.map(({ key }) => key),
        ];
        const index = (kind: string, columns: string[], ending: string) =>
            `CREATE ${kind}INDEX ${this.quote(`${name}_${ending}`)} ON ${path} ${this.list(columns)};`;
        return [
            `CREATE TABLE ${path} (`,
            lines.map((line) => `    ${line}`).join(',\n'),
            ');',
            ...(hasKey ? [] : [index('UNIQUE ', ['A', 'B'], 'AB_unique')]),
            index('', ['B'], 'B_index'),
            '',
        ].join('\n');
    }
}

export const prismaToSQL = (schema: string): string => {
    const provider = prismaProviderOf(schema) ?? 'postgresql';
    return new SQLWriter(
        readBlocks(schema),
        (provider === 'postgres' ? 'postgresql' : provider) as Provider
    ).write();
};
