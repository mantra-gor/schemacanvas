import { DatabaseType } from '@/lib/domain/database-type';
import { defaultSchemas } from '@/lib/data/default-schemas';
import {
    isMySQLFamily,
    isPostgresFamily,
} from '@/lib/data/sql-export/engine/dialects';
import { splitStatements, tokenizeSQL, type Token } from './tokenizer';
import { splitByComma, TokenReader } from './token-reader';
import {
    computedColumnWarning,
    expressionIndexWarning,
    partialIndexWarning,
} from './import-warnings';
import {
    findByName,
    hasCaseSensitiveColumns,
    sameName,
    sameText,
    splitPath,
} from './names';
import { resolveTypeAliases, type TypeAlias } from './type-aliases';
import type {
    DDLColumn,
    DDLEnumType,
    DDLForeignKey,
    DDLIndex,
    DDLName,
    DDLParseResult,
    DDLTable,
} from './ddl-types';

/** Words that may sit between CREATE and the kind of object being created */
const CREATE_KINDS = new Set([
    'TABLE',
    'VIEW',
    'INDEX',
    'DICTIONARY',
    'TYPE',
    'SCHEMA',
    'DATABASE',
    'SEQUENCE',
    'FUNCTION',
    'PROCEDURE',
    'TRIGGER',
    'PACKAGE',
    'EXTENSION',
    'ROLE',
    'USER',
    'STAGE',
    'STREAM',
    'TASK',
    'PIPE',
    'POLICY',
    'SYNONYM',
    'DOMAIN',
    'WAREHOUSE',
]);

/** Keywords that can only start a column option, never a data type */
const COLUMN_OPTIONS = new Set([
    'NOT',
    'NULL',
    'PRIMARY',
    'UNIQUE',
    'KEY',
    'DEFAULT',
    'REFERENCES',
    'FOREIGN',
    'CHECK',
    'CONSTRAINT',
    'COMMENT',
    'COLLATE',
    'AUTO_INCREMENT',
    'AUTOINCREMENT',
    'IDENTITY',
    'GENERATED',
    'AS',
    'ON',
    'OPTIONS',
    'CODEC',
    'TTL',
    'STATISTICS',
    'SETTINGS',
    'MATERIALIZED',
    'ALIAS',
    'EPHEMERAL',
    'WITH',
    'MASKING',
    'TAG',
    'PROJECTION',
    'ENABLE',
    'DISABLE',
    'ENFORCED',
    'VISIBLE',
    'INVISIBLE',
    'DEFERRABLE',
    'INITIALLY',
    'RELY',
    'NORELY',
    'NOVALIDATE',
    'VALIDATE',
    'SPARSE',
    'ROWGUIDCOL',
    'CHARACTER_SET',
    'VIRTUAL',
    'STORED',
    'PERSISTED',
    'CREATE',
    'FAMILY',
    'FIRST',
    'AFTER',
]);

/** Tables that a database makes for itself, which its dumps still list */
const OWN_TABLES: Partial<Record<DatabaseType, RegExp>> = {
    [DatabaseType.SQLITE]: /^sqlite_/i,
    // The rows of a materialized view without a table of its own
    [DatabaseType.CLICKHOUSE]: /^\.inner(_id)?\./,
};

/** What the modules of SQLite call the tables that hold a virtual table */
const SHADOW_TABLE =
    /_(data|idx|content|docsize|config|segments|segdir|stat|node|rowid|parent|info|chunks|rowids|auxiliary|vector_chunks\d+|metadatachunks\d+|metadatatext\d+)$/i;

/** Words that continue a multi-word type name after the first word */
const TYPE_CONTINUATIONS: Record<string, string[][]> = {
    DOUBLE: [['PRECISION']],
    CHARACTER: [['VARYING'], ['LARGE', 'OBJECT']],
    CHAR: [['VARYING'], ['LARGE', 'OBJECT'], ['BYTE']],
    NCHAR: [['VARYING'], ['LARGE', 'OBJECT']],
    NATIONAL: [
        ['CHARACTER', 'VARYING'],
        ['CHARACTER', 'LARGE', 'OBJECT'],
        ['CHAR', 'VARYING'],
        ['CHARACTER'],
        ['CHAR'],
        ['VARCHAR'],
    ],
    BINARY: [['VARYING'], ['LARGE', 'OBJECT']],
    BIT: [['VARYING']],
    LONG: [['RAW'], ['VARCHAR'], ['VARBINARY']],
};

const INTERVAL_WORDS = new Set([
    'YEAR',
    'MONTH',
    'DAY',
    'HOUR',
    'MINUTE',
    'SECOND',
    'TO',
]);

/** Words that may follow the type arguments and still belong to the type */
const TYPE_SUFFIXES = [
    ['WITH', 'LOCAL', 'TIME', 'ZONE'],
    ['WITH', 'TIME', 'ZONE'],
    ['WITHOUT', 'TIME', 'ZONE'],
    ['UNSIGNED', 'ZEROFILL'],
    ['UNSIGNED'],
    ['SIGNED'],
    ['ZEROFILL'],
];

/** Kinds of index written before the word INDEX, as in CREATE FULLTEXT INDEX */
const INDEX_KINDS: Record<string, string> = {
    FULLTEXT: 'fulltext',
    SPATIAL: 'spatial',
    CLUSTERED: 'clustered',
    // CockroachDB's name for GIN
    INVERTED: 'gin',
};

const REFERENTIAL_ACTIONS = [
    ['NO', 'ACTION'],
    ['RESTRICT'],
    ['CASCADE'],
    ['SET', 'NULL'],
    ['SET', 'DEFAULT'],
];

const TABLE_CLAUSES = new Set([
    'ENGINE',
    'ORDER',
    'PRIMARY',
    'PARTITION',
    'SAMPLE',
    'TTL',
    'SETTINGS',
    'COMMENT',
    'CLUSTER',
    'OPTIONS',
    'AS',
    'DEFAULT',
    'WITH',
]);

const ALTER_ACTIONS = new Set([
    'ADD',
    'ALTER',
    'CHANGE',
    'CHECK',
    'CLUSTER',
    'COMMENT',
    'DISABLE',
    'DROP',
    'ENABLE',
    'MODIFY',
    'NOCHECK',
    'OWNER',
    'RENAME',
    'SET',
    'VALIDATE',
]);

/** Words that can follow a table name in a query without being its alias */
const QUERY_KEYWORDS = new Set([
    'WHERE',
    'JOIN',
    'INNER',
    'LEFT',
    'RIGHT',
    'FULL',
    'CROSS',
    'OUTER',
    'NATURAL',
    'ON',
    'USING',
    'GROUP',
    'ORDER',
    'HAVING',
    'LIMIT',
    'UNION',
    'EXCEPT',
    'INTERSECT',
    'WINDOW',
    'QUALIFY',
    'FINAL',
    'SAMPLE',
    'PREWHERE',
    'WITH',
    'FOR',
    'OFFSET',
    'FETCH',
    'LATERAL',
    'TABLESAMPLE',
    'AT',
    'BEFORE',
    'CHANGES',
    'MATCH_RECOGNIZE',
    'PIVOT',
    'UNPIVOT',
]);

/** Oracle: q'[it's]', nq'!it's!' */
const Q_QUOTES =
    /'(?:[^']|'')*'|\b(n?)q'(?:\[([^]*?)\]|\(([^]*?)\)|\{([^]*?)\}|<([^]*?)>|(\S)([^]*?)\6)'/gi;

/** An expression without the notations that only one database has */
export const plainExpression = (
    expression: string,
    databaseType: DatabaseType
): string => {
    switch (databaseType) {
        case DatabaseType.COCKROACHDB:
            // 0:::DECIMAL says the type of a literal, as a cast does
            return expression.replace(
                /('(?:[^']|'')*')|:::/g,
                (_, literal?: string) => literal ?? '::'
            );
        case DatabaseType.ORACLE:
            return expression.replace(
                Q_QUOTES,
                (literal: string, prefix?: string, ...texts: string[]) => {
                    if (prefix === undefined) return literal;
                    const [a, b, c, d, , e] = texts;
                    const text = a ?? b ?? c ?? d ?? e;
                    return `${prefix}'${text.replace(/'/g, "''")}'`;
                }
            );
        default:
            return expression;
    }
};

export const createTable = (
    name: DDLName,
    line: number,
    kind: 'table' | 'view' | 'materialized view' = 'table'
): DDLTable => ({
    name,
    isView: kind !== 'table',
    isMaterializedView: kind === 'materialized view',
    columns: [],
    uniqueKeys: [],
    indexes: [],
    checks: [],
    sources: [],
    droppedClauses: [],
    line,
});

export const createColumn = (name: string, line: number): DDLColumn => ({
    name,
    type: '',
    baseType: '',
    isArray: false,
    primaryKey: false,
    unique: false,
    increment: false,
    line,
});

class DDLParser {
    private readonly typeAliases: TypeAlias[] = [];

    readonly result: DDLParseResult = {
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

    /** Set by SET search_path or USE SCHEMA for the statements after it */
    private currentSchema?: string;
    private readonly partitions = new Map<string, number>();
    private readonly virtualTables: string[] = [];

    constructor(
        private readonly sql: string,
        private readonly databaseType: DatabaseType
    ) {}

    parse(): DDLParseResult {
        const { tokens, problems } = tokenizeSQL(this.sql, this.databaseType);
        const split = splitStatements(this.sql, tokens);
        this.result.problems.push(
            ...problems.map((problem) => ({ ...problem, fatal: true })),
            // An unterminated string swallows the rest of the script, so
            // whatever is unbalanced after it is only noise
            ...(problems.length > 0 ? [] : split.problems)
        );

        const isSQLite = this.databaseType === DatabaseType.SQLITE;
        split.statements.forEach(({ tokens: statement }) => {
            const reader = new TokenReader(this.sql, statement, isSQLite);
            if (reader.accept('CREATE')) this.parseCreate(reader);
            else if (reader.accept('ALTER', 'TABLE')) this.parseAlter(reader);
            else if (reader.accept('ALTER', 'TYPE'))
                this.parseAlterType(reader);
            else if (
                reader.accept('DROP', 'TABLE') ||
                reader.accept('DROP', 'VIEW') ||
                reader.accept('DROP', 'MATERIALIZED', 'VIEW')
            ) {
                this.parseDrop(reader);
            } else if (reader.accept('RENAME', 'TABLE')) {
                this.parseRenameTables(reader);
            } else if (reader.accept('COMMENT')) this.parseComment(reader);
            else if (reader.accept('EXEC') || reader.accept('EXECUTE')) {
                this.parseExtendedProperty(reader);
            } else if (reader.accept('SET', 'SEARCH_PATH')) {
                if (!reader.accept('=')) reader.accept('TO');
                const schema = reader.next()?.value;
                // "$user" and an empty path name no schema
                this.currentSchema =
                    schema && !/^(\$|pg_catalog$|default$)/i.test(schema)
                        ? schema
                        : undefined;
            } else if (reader.accept('USE', 'SCHEMA')) {
                this.currentSchema = this.parseName(reader)?.name;
            } else if (
                reader.accept('INSERT', 'INTO', 'SQLITE_SCHEMA') ||
                reader.accept('INSERT', 'INTO', 'SQLITE_MASTER')
            ) {
                this.parseSchemaRow(reader);
            }
        });
        if (this.virtualTables.length > 0) this.removeShadowTables();
        resolveTypeAliases(this.result.tables, this.typeAliases).forEach(
            (message) => this.warn(message)
        );
        this.partitions.forEach((count, table) =>
            this.warn(
                `Table "${table}": its ${count === 1 ? 'partition is' : `${count} partitions are`} not shown as ${count === 1 ? 'a separate table' : 'separate tables'}`
            )
        );

        return this.result;
    }

    /** Reads a column from its parts, as a database catalog gives them */
    readColumn(
        name: string,
        type: string,
        defaultText?: string | null
    ): DDLColumn {
        const column = createColumn(name, 0);
        const { tokens } = tokenizeSQL(type, this.databaseType);
        const reader = new TokenReader(type, tokens);
        this.parseType(reader, column);
        if (!reader.done) {
            column.type = type.trim();
            column.baseType = column.type;
            column.typeName = undefined;
        }
        if (defaultText) column.default = this.defaultValue(defaultText.trim());
        return column;
    }

    private warn(message: string) {
        if (!this.result.warnings.includes(message)) {
            this.result.warnings.push(message);
        }
    }

    private parseName(reader: TokenReader): DDLName | undefined {
        const parts: string[] = [];
        do {
            let part = reader.identifier();
            if (part === undefined) break;
            // BigQuery project ids may contain unquoted dashes
            while (
                this.databaseType === DatabaseType.BIGQUERY &&
                reader.is('-') &&
                reader.peek()?.start === reader.peek(-1)?.end
            ) {
                reader.next();
                part += `-${reader.next()?.value ?? ''}`;
            }
            // BigQuery also allows one pair of backticks around the path
            if (
                this.databaseType === DatabaseType.BIGQUERY &&
                part.includes('.')
            ) {
                parts.push(...part.split('.'));
            } else {
                parts.push(part);
            }
        } while (reader.accept('.'));

        return parts.length > 0 ? splitPath(parts) : undefined;
    }

    /** The name of an object the statement creates or changes */
    private parseObjectName(reader: TokenReader): DDLName | undefined {
        const name = this.parseName(reader);
        return name && !name.schema && this.currentSchema
            ? splitPath([this.currentSchema, name.name])
            : name;
    }

    private findTable(name: DDLName): DDLTable | undefined {
        const { tables } = this.result;
        const candidates = tables.filter((table) =>
            sameText(table.name.name, name.name)
        );
        // "User" and user can be two tables
        const exact = candidates.filter(
            (table) => table.name.name === name.name
        );
        const inSchema = (list: DDLTable[]) =>
            list.find((table) => sameText(table.name.schema, name.schema));
        return (
            inSchema(exact) ??
            inSchema(candidates) ??
            (candidates.length === 1 || !name.schema
                ? (exact[0] ?? candidates[0])
                : undefined)
        );
    }

    /** Adds a table or view unless the script already defined it */
    private addTable(table: DDLTable, isReplacing: boolean) {
        const { result } = this;
        const schemaOf = ({ schema }: DDLName) =>
            schema ?? defaultSchemas[this.databaseType];
        const previous = result.tables.find(
            (other) =>
                other.name.name === table.name.name &&
                sameText(schemaOf(other.name), schemaOf(table.name))
        );
        if (previous && !isReplacing) {
            this.warn(
                `Line ${table.line}: "${table.name.name}" is defined twice; the first definition was kept`
            );
            return;
        }
        if (previous) this.removeTable(previous);
        result.tables.push(table);
    }

    private parseCreate(reader: TokenReader) {
        const modifiers = new Set<string>();
        for (let i = 0; i < 20; i++) {
            const token = reader.next();
            if (!token) return;
            if (token.type !== 'word') continue;
            if (CREATE_KINDS.has(token.upper)) {
                if (token.upper === 'TABLE') this.parseTable(reader, modifiers);
                else if (token.upper === 'VIEW') {
                    this.parseView(reader, modifiers);
                } else if (token.upper === 'INDEX') {
                    this.parseIndex(reader, modifiers);
                } else if (token.upper === 'TYPE') {
                    this.parseCreateType(reader);
                } else if (token.upper === 'DOMAIN') {
                    this.parseCreateDomain(reader);
                }
                return;
            }
            modifiers.add(token.upper);
        }
    }

    private parseCreateType(reader: TokenReader) {
        reader.accept('IF', 'NOT', 'EXISTS');
        const line = reader.line;
        const name = this.parseObjectName(reader);
        if (!name) return;

        if (reader.accept('FROM')) {
            this.parseTypeAlias(reader, name, line);
        } else if (reader.accept('AS', 'ENUM')) {
            this.result.enumTypes.push({
                name,
                values: (reader.group() ?? [])
                    .filter((token) => token.type === 'string')
                    .map((token) => token.value),
            });
        } else if (reader.is('AS', '(')) {
            reader.next();
            this.result.compositeTypes.push({
                name,
                fields: splitByComma(reader.group()!).flatMap((part) => {
                    const field = this.parseColumn(
                        reader.sub(part),
                        createTable(name, line)
                    );
                    return field?.type
                        ? [
                              {
                                  field: field.name,
                                  type: `${field.type}${field.isArray ? '[]' : ''}`,
                              },
                          ]
                        : [];
                }),
            });
        } else {
            this.warn(
                `Line ${line}: type "${name.name}" is neither an enum nor a composite type and was skipped`
            );
        }
    }

    private parseCreateDomain(reader: TokenReader) {
        const line = reader.line;
        const name = this.parseObjectName(reader);
        if (!name) return;
        reader.accept('AS');
        this.parseTypeAlias(reader, name, line);
    }

    private parseTypeAlias(reader: TokenReader, name: DDLName, line: number) {
        const definition = createColumn(name.name, line);
        const constraints = createTable(name, line);
        this.parseType(reader, definition);
        this.parseColumnOptions(reader, definition, constraints);
        if (!definition.type) return;
        this.typeAliases.push({
            name,
            definition,
            hasCheck: constraints.checks.length > 0,
        });
    }

    /** ALTER TYPE mood ADD VALUE 'fine' AFTER 'sad' */
    private parseAlterType(reader: TokenReader) {
        const name = this.parseName(reader);
        const type = name && this.findEnumType(name);
        if (!type) return;

        if (reader.accept('ADD', 'VALUE')) {
            reader.accept('IF', 'NOT', 'EXISTS');
            const value = reader.next()?.value;
            if (value === undefined || type.values.includes(value)) return;
            const isBefore = reader.accept('BEFORE');
            const isRelative = isBefore || reader.accept('AFTER');
            const neighbour = type.values.indexOf(reader.next()?.value ?? '');
            const position =
                isRelative && neighbour !== -1
                    ? neighbour + (isBefore ? 0 : 1)
                    : type.values.length;
            type.values.splice(position, 0, value);
        } else if (reader.accept('RENAME', 'VALUE')) {
            const position = type.values.indexOf(reader.next()?.value ?? '');
            reader.accept('TO');
            const value = reader.next()?.value;
            if (position !== -1 && value !== undefined) {
                type.values[position] = value;
            }
        }
    }

    private findEnumType(name: DDLName): DDLEnumType | undefined {
        return this.result.enumTypes.find((type) => sameName(type.name, name));
    }

    /** DROP TABLE [IF EXISTS] a, b: often precedes the CREATE statement */
    private parseDrop(reader: TokenReader) {
        reader.accept('IF', 'EXISTS');
        do {
            const name = this.parseObjectName(reader);
            const table = name && this.findTable(name);
            if (table) this.removeTable(table);
        } while (reader.accept(','));
    }

    private removeTable(table: DDLTable) {
        const { result } = this;
        result.removedTables.push(table.name);
        result.tables = result.tables.filter((other) => other !== table);
        result.foreignKeys = result.foreignKeys.filter(
            (foreignKey) => !sameName(foreignKey.table, table.name)
        );
    }

    /** The sqlite3 client writes virtual tables into its dumps like this */
    private parseSchemaRow(reader: TokenReader) {
        const line = reader.line;
        const statement = reader
            .rest()
            .find(
                ({ type, value }) =>
                    type === 'string' && /^\s*CREATE\s+VIRTUAL\b/i.test(value)
            )?.value;
        if (!statement) return;
        const { tokens } = tokenizeSQL(statement, this.databaseType);
        const row = new TokenReader(statement, tokens, true);
        row.accept('CREATE', 'VIRTUAL', 'TABLE');
        this.skipVirtualTable(row, line);
    }

    private skipVirtualTable(reader: TokenReader, line = reader.line) {
        reader.accept('IF', 'NOT', 'EXISTS');
        const name = this.parseName(reader)?.name;
        if (!name) return;
        this.virtualTables.push(name);
        this.warn(`Line ${line}: "${name}" is a virtual table and was skipped`);
    }

    private removeShadowTables() {
        this.result.tables
            .filter(({ name: { name } }) =>
                this.virtualTables.some(
                    (virtualTable) =>
                        sameText(
                            name.replace(SHADOW_TABLE, ''),
                            virtualTable
                        ) && !sameText(name, virtualTable)
                )
            )
            .forEach((table) => this.removeTable(table));
    }

    private parseTable(reader: TokenReader, modifiers: Set<string>) {
        const { result } = this;
        result.tableStatements++;
        if (modifiers.has('VIRTUAL')) {
            this.skipVirtualTable(reader);
            return;
        }
        reader.accept('IF', 'NOT', 'EXISTS');
        if (reader.peek(1)?.upper !== '(') reader.accept('ONLY');
        const line = reader.line;
        const name = this.parseObjectName(reader);
        if (!name) {
            this.warn(`Line ${line}: CREATE TABLE without a table name`);
            result.unreadTables++;
            return;
        }
        if (OWN_TABLES[this.databaseType]?.test(name.name)) return;
        const isTemporary =
            modifiers.has('TEMPORARY') ||
            modifiers.has('TEMP') ||
            name.name.startsWith('#');
        if (isTemporary) {
            this.warn(
                `Line ${line}: "${name.name}" is a temporary table and was skipped`
            );
            return;
        }

        const table = createTable(name, line);
        const isReplacing = modifiers.has('REPLACE');
        if (reader.accept('ON', 'CLUSTER')) reader.next();
        // Snowflake's GET_DDL prints it before the columns
        if (reader.accept('CLUSTER', 'BY')) {
            table.droppedClauses.push('CLUSTER BY');
            while (!reader.done && !reader.is('(')) reader.next();
            reader.group();
        }

        if (reader.accept('PARTITION', 'OF')) {
            this.skipPartition(this.parseName(reader));
            return;
        }
        let isCopy = reader.is('AS');
        if (reader.accept('LIKE') || reader.accept('CLONE')) {
            isCopy = true;
            const source = this.parseName(reader);
            if (source && this.copyColumns(source, table, true)) {
                this.addTable(table, isReplacing);
                return;
            }
        }

        const body = reader.group();
        if (!body) {
            if (!isCopy) result.unreadTables++;
            this.warn(
                isCopy
                    ? `Line ${line}: table "${name.name}" is created from another query or table, so its columns are unknown and it was skipped`
                    : `Line ${line}: table "${name.name}" has no column list and was skipped`
            );
            return;
        }

        splitByComma(body).forEach((part) => {
            this.parseTableElement(reader.sub(part), table);
        });
        this.parseTableClauses(reader, table);
        this.addTable(table, isReplacing);
    }

    /** Partitions hold rows of the table they belong to */
    private skipPartition(parent: DDLName | undefined) {
        const name = parent?.name ?? '';
        this.partitions.set(name, (this.partitions.get(name) ?? 0) + 1);
    }

    /** Puts the columns of another table before the table's own */
    private copyColumns(
        from: DDLName,
        table: DDLTable,
        withKeys: boolean
    ): boolean {
        const source = this.findTable({
            ...from,
            schema: from.schema ?? table.name.schema,
        });
        if (!source) return false;
        const copies = source.columns
            .filter((column) => !this.findColumn(table, column.name))
            .map((column) => ({
                ...column,
                primaryKey: withKeys && column.primaryKey,
                unique: withKeys && column.unique,
            }));
        table.columns = [...copies, ...table.columns];
        if (withKeys) {
            table.primaryKey = source.primaryKey && {
                columns: source.primaryKey.columns,
            };
            table.uniqueKeys = source.uniqueKeys.map(({ columns }) => ({
                columns,
            }));
            table.indexes = source.indexes.map((index) => ({ ...index }));
        }
        return true;
    }

    private parseTableElement(reader: TokenReader, table: DDLTable) {
        if (this.parseConstraint(reader, table)) return;

        // CockroachDB adds columns of its own and hides them
        const isInternal =
            this.databaseType === DatabaseType.COCKROACHDB &&
            /^(rowid|crdb_)/.test(reader.peek()?.value ?? '') &&
            reader.text(reader.tokens).includes(' NOT VISIBLE');
        if (isInternal) return;

        const column = this.parseColumn(reader, table);
        if (!column) {
            this.warn(
                `Line ${reader.line}: could not read "${reader
                    .text(reader.tokens)
                    .slice(0, 60)}" in table "${table.name.name}"`
            );
            return;
        }
        if (this.hasColumn(table, column.name)) {
            this.warn(
                `Line ${column.line}: column "${column.name}" is defined twice in table "${table.name.name}"; the first definition was kept`
            );
            return;
        }
        table.columns.push(column);
    }

    /** Returns false when the element is a column definition */
    private parseConstraint(reader: TokenReader, table: DDLTable): boolean {
        const line = reader.line;
        let name: string | undefined;

        if (reader.accept('CONSTRAINT')) {
            // MySQL allows CONSTRAINT without a name
            const isUnnamed =
                reader.is('PRIMARY', 'KEY') ||
                reader.is('FOREIGN', 'KEY') ||
                reader.is('UNIQUE', '(') ||
                reader.is('CHECK', '(');
            if (!isUnnamed) name = reader.identifier();
            const kind = reader.next()?.upper ?? '';
            if (!this.parseConstraintBody(kind, reader, table, name, line)) {
                this.warn(
                    `Line ${line}: constraint "${name ?? ''}" of table "${table.name.name}" is not supported and was skipped`
                );
            }
            return true;
        }

        if (this.parseInlineIndex(reader, table)) return true;

        if (
            reader.is('PRIMARY', 'KEY') ||
            reader.is('FOREIGN', 'KEY') ||
            reader.is('CHECK', '(') ||
            reader.is('UNIQUE') ||
            reader.is('DEFAULT')
        ) {
            const kind = reader.next()!.upper;
            return this.parseConstraintBody(kind, reader, table, name, line);
        }

        if (reader.accept('LIKE')) {
            const source = this.parseName(reader);
            if (!source || !this.copyColumns(source, table, false)) {
                table.droppedClauses.push('LIKE');
            }
            return true;
        }

        if (
            reader.is('EXCLUDE') ||
            (reader.is('PROJECTION') && reader.peek(2)?.upper === '(') ||
            (reader.is('PERIOD', 'FOR') && reader.peek(2) !== undefined) ||
            reader.is('SUPPLEMENTAL', 'LOG')
        ) {
            table.droppedClauses.push(reader.peek()!.upper);
            return true;
        }

        return false;
    }

    private parseConstraintBody(
        kind: string,
        reader: TokenReader,
        table: DDLTable,
        name: string | undefined,
        line: number
    ): boolean {
        switch (kind) {
            case 'PRIMARY': {
                reader.accept('KEY');
                while (!reader.done && !reader.is('(')) reader.next();
                table.primaryKey = { name, columns: this.columnList(reader) };
                return true;
            }
            case 'UNIQUE': {
                // UNIQUE [KEY|INDEX] [name] [CLUSTERED] (columns)
                if (!reader.accept('KEY')) reader.accept('INDEX');
                while (!reader.done && !reader.is('(')) {
                    const token = reader.next()!;
                    if (
                        !/^(NON)?CLUSTERED$|^NULLS$|^NOT$|^DISTINCT$|^USING$|^BTREE$|^HASH$/.test(
                            token.upper
                        )
                    ) {
                        name ??= token.value;
                    }
                }
                const columns = this.indexColumns(reader, name, table);
                if (columns) table.uniqueKeys.push({ name, columns });
                return true;
            }
            case 'FOREIGN': {
                reader.accept('KEY');
                if (!reader.is('(')) name ??= reader.identifier();
                const columns = this.columnList(reader);
                while (!reader.done && !reader.is('REFERENCES')) reader.next();
                this.parseReferences(reader, table.name, columns, name, line);
                return true;
            }
            case 'DEFAULT': {
                // T-SQL: ADD CONSTRAINT name DEFAULT (expression) FOR column
                if (reader.done) return false;
                const value = reader.expression((current) => current.is('FOR'));
                if (!reader.accept('FOR')) return false;
                const column = this.findColumn(table, reader.identifier());
                if (column) column.default = this.defaultValue(value);
                return true;
            }
            case 'CHECK': {
                // ClickHouse writes CHECK without parentheses
                const group = reader.group();
                const expression = group
                    ? reader.text(group)
                    : reader.done
                      ? ''
                      : reader.expression(() => false);
                if (expression) {
                    table.checks.push(
                        plainExpression(expression, this.databaseType)
                    );
                }
                return true;
            }
            default:
                return false;
        }
    }

    private parseInlineIndex(reader: TokenReader, table: DDLTable): boolean {
        if (
            isMySQLFamily(this.databaseType) &&
            (reader.is('KEY') ||
                reader.is('INDEX') ||
                reader.is('FULLTEXT') ||
                reader.is('SPATIAL'))
        ) {
            const first = reader.next()!.upper;
            if (first === 'FULLTEXT' || first === 'SPATIAL') {
                if (!reader.accept('KEY')) reader.accept('INDEX');
            }
            const name = reader.is('(') ? undefined : reader.identifier();
            this.addIndex(reader, table, {
                name,
                unique: false,
                type: INDEX_KINDS[first],
            });
            return true;
        }

        if (this.databaseType === DatabaseType.COCKROACHDB) {
            // How columns are grouped on disk
            if (reader.is('FAMILY')) return true;
            const kind = ['UNIQUE', 'INVERTED', 'VECTOR'].find((word) =>
                reader.is(word, 'INDEX')
            );
            if (kind) reader.next();
            if (!reader.accept('INDEX')) return false;
            const name = reader.is('(') ? undefined : reader.identifier();
            this.addIndex(reader, table, {
                name,
                unique: kind === 'UNIQUE',
                type: kind && INDEX_KINDS[kind],
            });
            return true;
        }

        if (
            reader.is('INDEX') &&
            (this.databaseType === DatabaseType.CLICKHOUSE ||
                this.databaseType === DatabaseType.SNOWFLAKE ||
                this.databaseType === DatabaseType.SQL_SERVER)
        ) {
            const hasColumns = reader.tokens.some((token) =>
                ['(', 'TYPE'].includes(token.upper)
            );
            if (!hasColumns) return false;
            reader.next();
            const name = reader.identifier();
            if (this.databaseType === DatabaseType.CLICKHOUSE) {
                // INDEX name expression TYPE type GRANULARITY n
                const group = reader.is('(')
                    ? reader.group()!
                    : [reader.next()!].filter(Boolean);
                const columns = this.columnNames(reader.sub(group));
                const isPlain = reader.is('TYPE') && columns.length > 0 && name;
                if (isPlain) {
                    table.indexes.push({ name, columns, unique: false });
                } else {
                    this.warn(
                        `Line ${reader.line}: data skipping index "${name ?? ''}" of table "${table.name.name}" uses an expression and was skipped`
                    );
                }
                return true;
            }
            const isUnique = reader.accept('UNIQUE');
            this.addIndex(reader, table, {
                name,
                unique: isUnique,
                type: INDEX_KINDS[reader.peek()?.upper ?? ''],
            });
            return true;
        }

        return false;
    }

    /** Reads an index from its column list on */
    private addIndex(
        reader: TokenReader,
        table: DDLTable,
        { name, unique, type }: Omit<DDLIndex, 'columns'>
    ) {
        while (!reader.done && !reader.is('(')) reader.next();
        const columns = this.indexColumns(reader, name, table);
        if (!columns) return;
        while (!reader.done && !reader.is('WHERE')) {
            // CockroachDB writes the method of a hash-sharded index last
            const isHash =
                this.databaseType === DatabaseType.COCKROACHDB &&
                reader.accept('USING', 'HASH');
            if (isHash) type = 'hash';
            else reader.skip();
        }
        const isPartial = !reader.done;
        if (isPartial) this.warn(partialIndexWarning(table, name, unique));
        table.indexes.push({
            name,
            columns,
            unique: unique && !isPartial,
            type,
        });
    }

    private columnList(reader: TokenReader): string[] {
        const group = reader.group();
        return group ? this.columnNames(reader.sub(group)) : [];
    }

    /** The columns of an index; one on expressions has to be skipped */
    private indexColumns(
        reader: TokenReader,
        name: string | undefined,
        table: DDLTable
    ): string[] | undefined {
        const group = reader.group() ?? [];
        const columns = this.columnNames(reader.sub(group));
        if (columns.length > 0 && columns.length === splitByComma(group).length)
            return columns;
        this.warn(expressionIndexWarning(table, name));
        return undefined;
    }

    private columnNames(reader: TokenReader): string[] {
        return splitByComma(reader.tokens).flatMap((part) => {
            const [first, second] = part;
            const isExpression =
                (first.type !== 'word' && first.type !== 'quoted') ||
                (second !== undefined &&
                    second.type !== 'word' &&
                    // MySQL prefix lengths: name(10)
                    !(second.upper === '(' && part[2]?.type === 'number'));
            return isExpression ? [] : [first.value];
        });
    }

    private parseReferences(
        reader: TokenReader,
        table: DDLName,
        columns: string[],
        name: string | undefined,
        line: number
    ) {
        if (!reader.accept('REFERENCES')) return;
        const referencedTable = this.parseName(reader);
        if (!referencedTable || columns.length === 0) return;

        const foreignKey: DDLForeignKey = {
            name,
            table,
            columns,
            referencedTable,
            referencedColumns: this.columnList(reader),
            line,
        };
        while (!reader.done) {
            if (reader.accept('ON', 'DELETE')) {
                foreignKey.onDelete = this.parseAction(reader);
            } else if (reader.accept('ON', 'UPDATE')) {
                foreignKey.onUpdate = this.parseAction(reader);
            } else if (reader.accept('MATCH')) {
                reader.next();
            } else if (
                !reader.accept('NOT', 'ENFORCED') &&
                !reader.accept('NOT', 'DEFERRABLE') &&
                !reader.accept('NOT', 'VALID') &&
                !reader.accept('NOT', 'FOR', 'REPLICATION') &&
                !reader.accept('DEFERRABLE') &&
                !reader.accept('ENFORCED') &&
                !reader.accept('INITIALLY', 'DEFERRED') &&
                !reader.accept('INITIALLY', 'IMMEDIATE')
            ) {
                break;
            }
        }
        this.result.foreignKeys.push(foreignKey);
    }

    private parseAction(reader: TokenReader): string | undefined {
        return REFERENTIAL_ACTIONS.find((words) =>
            reader.accept(...words)
        )?.join(' ');
    }

    private parseColumn(
        reader: TokenReader,
        table: DDLTable
    ): DDLColumn | undefined {
        const line = reader.line;
        const name = reader.identifier();
        if (!name) return undefined;

        const column = createColumn(name, line);
        this.parseType(reader, column);
        const [first, second] = name.split('"');
        if (
            isPostgresFamily(this.databaseType) &&
            !column.type &&
            first &&
            second
        ) {
            // Some tools write "status""order_status" without the space
            column.name = first;
            column.type = `"${second}"`;
            column.baseType = second;
            column.typeName = splitPath([second]);
        }
        this.parseColumnOptions(reader, column, table);
        return column;
    }

    private parseType(reader: TokenReader, column: DDLColumn) {
        const first = reader.peek();
        if (
            !first ||
            (first.type !== 'word' && first.type !== 'quoted') ||
            reader.isAny(COLUMN_OPTIONS)
        ) {
            return;
        }

        const start = reader.position;
        const typeName = this.parseName(reader)!;
        const words = [typeName.name];

        if (first.upper === 'INTERVAL') {
            // INTERVAL DAY(2) TO SECOND(6)
            while (reader.isAny(INTERVAL_WORDS)) {
                words.push(reader.next()!.value.toLowerCase());
                reader.group();
            }
        } else if (this.databaseType === DatabaseType.SQLITE) {
            // Any words will do: UNSIGNED BIG INT
            while (
                reader.peek()?.type === 'word' &&
                !reader.isAny(COLUMN_OPTIONS)
            ) {
                words.push(reader.next()!.value.toLowerCase());
            }
        } else {
            const continuation = TYPE_CONTINUATIONS[first.upper]?.find((rest) =>
                reader.accept(...rest)
            );
            if (continuation) {
                words.push(...continuation.map((word) => word.toLowerCase()));
            }
        }

        if (reader.is('<')) {
            // BigQuery ARRAY<...> and STRUCT<...>
            let depth = 0;
            do {
                const token = reader.next()!;
                if (token.upper === '<') depth++;
                else if (token.upper === '>') depth--;
            } while (depth > 0 && !reader.done);
        }

        const args = reader.group();
        if (args) column.typeArgs = reader.text(args);

        const suffix = TYPE_SUFFIXES.find((rest) => reader.accept(...rest));
        if (suffix) words.push(...suffix.map((word) => word.toLowerCase()));

        column.type = reader.text(reader.tokens.slice(start, reader.position));
        column.baseType = words.join(' ');
        if (words.length === 1) column.typeName = typeName;

        // integer[], integer[3][3] or integer ARRAY[4]
        if (isPostgresFamily(this.databaseType) && reader.accept('ARRAY')) {
            column.isArray = true;
        }
        while (reader.is('[')) {
            column.isArray = true;
            while (!reader.done && !reader.accept(']')) reader.next();
        }
    }

    private parseColumnOptions(
        reader: TokenReader,
        column: DDLColumn,
        table: DDLTable
    ) {
        const endOfExpression = (current: TokenReader) =>
            current.isAny(COLUMN_OPTIONS) && !current.is('AS');
        let constraintName: string | undefined;

        while (!reader.done) {
            const line = reader.line;
            if (reader.accept('CONSTRAINT')) {
                constraintName = reader.identifier();
                continue;
            }
            if (reader.accept('NOT', 'NULL')) {
                column.nullable = false;
            } else if (
                reader.accept('NOT', 'ENFORCED') ||
                reader.accept('NOT', 'FOR', 'REPLICATION')
            ) {
                // Accepted, but a diagram has no notion of enforcement
            } else if (reader.accept('NULL')) {
                column.nullable = true;
            } else if (reader.accept('PRIMARY', 'KEY')) {
                column.primaryKey = true;
                column.nullable ??= false;
                if (constraintName) {
                    table.primaryKey = {
                        name: constraintName,
                        columns: [column.name],
                    };
                }
            } else if (reader.accept('UNIQUE')) {
                reader.accept('KEY');
                column.unique = true;
            } else if (reader.accept('DEFAULT') || reader.accept('EPHEMERAL')) {
                if (reader.done) break;
                // Oracle: DEFAULT ON NULL expression
                reader.accept('ON', 'NULL');
                column.default = this.defaultValue(
                    reader.expression(endOfExpression)
                );
            } else if (reader.accept('FOREIGN', 'KEY')) {
                // T-SQL: column type FOREIGN KEY REFERENCES other(id)
            } else if (reader.is('REFERENCES')) {
                this.parseReferences(
                    reader,
                    table.name,
                    [column.name],
                    constraintName,
                    line
                );
            } else if (reader.accept('CHECK')) {
                const group = reader.group();
                if (group) {
                    table.checks.push(
                        plainExpression(reader.text(group), this.databaseType)
                    );
                }
            } else if (reader.accept('COMMENT')) {
                reader.accept('=');
                if (reader.peek()?.type === 'string') {
                    column.comment = reader.next()!.value;
                }
            } else if (
                reader.accept('AUTO_INCREMENT') ||
                reader.accept('AUTOINCREMENT') ||
                reader.accept('IDENTITY')
            ) {
                column.increment = true;
                reader.group();
            } else if (reader.accept('GENERATED')) {
                if (!reader.accept('ALWAYS')) {
                    reader.accept('BY', 'DEFAULT');
                    reader.accept('ON', 'NULL');
                }
                reader.accept('AS');
                if (reader.accept('IDENTITY')) {
                    column.increment = true;
                    reader.group();
                } else if (reader.group()) {
                    this.warn(computedColumnWarning(table, column));
                }
            } else if (
                reader.accept('MATERIALIZED') ||
                reader.accept('ALIAS')
            ) {
                table.droppedClauses.push(reader.peek(-1)!.upper);
                if (!reader.done) reader.expression(endOfExpression);
            } else if (reader.accept('AS')) {
                this.warn(computedColumnWarning(table, column));
                reader.group();
            } else if (reader.accept('ON', 'UPDATE')) {
                // MySQL: refreshes a timestamp with every change of the row
                if (reader.done) break;
                const value = reader.expression(endOfExpression);
                column.default = `${column.default ?? 'NULL'} ON UPDATE ${value}`;
            } else if (reader.accept('FIRST')) {
                column.after = null;
            } else if (reader.accept('AFTER')) {
                column.after = reader.identifier();
            } else if (reader.accept('COLLATE')) {
                const name =
                    reader.peek()?.type === 'string'
                        ? reader.next()!.value
                        : this.parseName(reader)?.name;
                // PostgreSQL's name for the collation of the database
                if (name !== 'default') column.collation = name;
            } else if (reader.accept('OPTIONS')) {
                const options = reader.group();
                if (options) {
                    column.comment =
                        this.description(reader.sub(options)) ?? column.comment;
                }
            } else {
                reader.skip();
                continue;
            }
            constraintName = undefined;
        }
    }

    private defaultValue(text: string): string | undefined {
        // The same as no default at all
        if (/^\(*\s*null\s*\)*(:::?[\w ."]+)?$/i.test(text)) return undefined;
        if (this.databaseType !== DatabaseType.SQL_SERVER) {
            return plainExpression(text, this.databaseType);
        }
        // SQL Server scripts wrap every value: ((0)), (getdate())
        let value = text;
        while (this.isWrapped(value)) value = value.slice(1, -1).trim();
        return value;
    }

    /** Whether the first parenthesis is closed by the last one */
    private isWrapped(text: string): boolean {
        const { tokens } = tokenizeSQL(text, this.databaseType);
        const group = new TokenReader(text, tokens);
        return Boolean(group.group()?.length) && group.done;
    }

    /** Reads `description = '...'` from a BigQuery OPTIONS list */
    private description(reader: TokenReader): string | undefined {
        for (const part of splitByComma(reader.tokens)) {
            if (
                part[0]?.upper === 'DESCRIPTION' &&
                part[1]?.upper === '=' &&
                part[2]?.type === 'string'
            ) {
                return part
                    .slice(2)
                    .filter((token) => token.type === 'string')
                    .map((token) => token.value)
                    .join('');
            }
        }
        return undefined;
    }

    private parseTableClauses(reader: TokenReader, table: DDLTable) {
        const endOfClause = (current: TokenReader) =>
            current.isAny(TABLE_CLAUSES) || current.is(',');
        let orderBy: string[] | undefined;

        while (!reader.done) {
            if (reader.accept('COMMENT')) {
                reader.accept('=');
                if (reader.peek()?.type === 'string') {
                    table.comment = reader.next()!.value;
                }
            } else if (reader.accept('OPTIONS')) {
                const options = reader.group();
                if (options) {
                    table.comment = this.description(reader.sub(options));
                    if (
                        splitByComma(options).some(
                            (part) => part[0].upper !== 'DESCRIPTION'
                        )
                    ) {
                        table.droppedClauses.push('OPTIONS');
                    }
                }
            } else if (
                this.databaseType === DatabaseType.CLICKHOUSE &&
                (reader.is('ORDER', 'BY') || reader.is('PRIMARY', 'KEY'))
            ) {
                const isOrder = reader.next()!.upper === 'ORDER';
                reader.next();
                const key = this.clickHouseKey(
                    reader,
                    endOfClause,
                    table,
                    isOrder ? 'ORDER BY' : 'PRIMARY KEY'
                );
                if (isOrder) orderBy = key;
                else table.primaryKey = { columns: key };
            } else if (reader.accept('ENGINE')) {
                reader.accept('=');
                const engine = reader.identifier() ?? '';
                const args = reader.group();
                const isDefault =
                    /^(MergeTree|InnoDB)$/i.test(engine) && !args?.length;
                if (!isDefault) table.droppedClauses.push('ENGINE');
            } else if (
                reader.is('PARTITION', 'BY') ||
                reader.is('CLUSTER', 'BY') ||
                reader.is('SAMPLE', 'BY') ||
                reader.is('PARTITIONED', 'BY')
            ) {
                table.droppedClauses.push(`${reader.peek()!.upper} BY`);
                reader.next();
                reader.next();
                if (!reader.done) reader.expression(endOfClause);
            } else if (reader.accept('INHERITS')) {
                const parents = splitByComma(reader.group() ?? []).reverse();
                parents.forEach((part) => {
                    const parent = this.parseName(reader.sub(part));
                    if (!parent || !this.copyColumns(parent, table, false)) {
                        table.droppedClauses.push('INHERITS');
                    }
                });
            } else if (reader.accept('LOCALITY')) {
                table.droppedClauses.push('LOCALITY');
            } else if (reader.accept('SETTINGS')) {
                const settings: string[] = [];
                do {
                    settings.push(reader.expression(endOfClause));
                } while (reader.accept(','));
                // ClickHouse adds this to every table
                const isUsual = settings.every((setting) =>
                    /^index_granularity\s*=\s*8192$/i.test(setting)
                );
                if (!isUsual) table.droppedClauses.push('SETTINGS');
            } else if (reader.accept('TTL')) {
                table.droppedClauses.push('TTL');
            } else if (reader.accept('AS')) {
                break;
            } else {
                reader.skip();
            }
        }

        // MergeTree uses the sorting key as primary key unless told otherwise
        if (orderBy && !table.primaryKey?.columns.length) {
            table.primaryKey = { columns: orderBy };
        } else if (orderBy) {
            const extra = orderBy.filter(
                (column) => !table.primaryKey!.columns.includes(column)
            );
            if (extra.length > 0) {
                this.warn(
                    `Table "${table.name.name}": ORDER BY columns ${extra.join(', ')} are not part of the primary key and are not kept`
                );
            }
        }
    }

    private clickHouseKey(
        reader: TokenReader,
        isEnd: (reader: TokenReader) => boolean,
        table: DDLTable,
        clause: string
    ): string[] {
        if (reader.done) return [];
        const isTuple = reader.accept('TUPLE');
        if (reader.done) return [];
        const from = reader.position;
        reader.expression(isEnd);
        let tokens = reader.tokens.slice(from, reader.position);
        const isGroup =
            tokens[0]?.upper === '(' &&
            tokens[tokens.length - 1]?.upper === ')';
        if (isGroup) tokens = tokens.slice(1, -1);
        else if (isTuple) return [];

        const parts = splitByComma(tokens);
        const columns = this.columnNames(reader.sub(tokens));
        if (columns.length < parts.length) {
            this.warn(
                `Table "${table.name.name}": ${clause} uses expressions that a diagram key cannot hold; only plain columns were kept`
            );
        }
        return columns;
    }

    private parseView(reader: TokenReader, modifiers: Set<string>) {
        reader.accept('IF', 'NOT', 'EXISTS');
        const line = reader.line;
        const name = this.parseObjectName(reader);
        if (!name) return;

        const view = createTable(
            name,
            line,
            modifiers.has('MATERIALIZED') ? 'materialized view' : 'view'
        );

        const readColumns = () =>
            splitByComma(reader.group() ?? []).forEach((part) => {
                const column = this.parseColumn(reader.sub(part), view);
                if (column) view.columns.push(column);
            });
        readColumns();
        while (!reader.done && !reader.is('AS')) {
            if (
                this.databaseType === DatabaseType.CLICKHOUSE &&
                reader.accept('TO')
            ) {
                // The table that stores the rows comes before the columns
                this.parseName(reader);
                readColumns();
            } else if (reader.accept('COMMENT')) {
                reader.accept('=');
                if (reader.peek()?.type === 'string') {
                    view.comment = reader.next()!.value;
                }
            } else if (reader.accept('OPTIONS')) {
                const options = reader.group();
                if (options) {
                    view.comment = this.description(reader.sub(options));
                }
            } else {
                reader.skip();
            }
        }
        reader.accept('AS');
        this.parseQuery(reader, view);
        this.addTable(view, modifiers.has('REPLACE') || modifiers.has('ALTER'));
    }

    private parseQuery(reader: TokenReader, view: DDLTable) {
        let query = reader.rest();
        const isWrapped =
            query[0]?.upper === '(' && query[query.length - 1]?.upper === ')';
        if (isWrapped) query = query.slice(1, -1);

        const commonTables = new Set<string>();
        query.forEach((token, index) => {
            if (
                (token.type === 'word' || token.type === 'quoted') &&
                query[index + 1]?.upper === 'AS' &&
                query[index + 2]?.upper === '(' &&
                query[index + 3]?.upper === 'SELECT'
            ) {
                commonTables.add(token.value.toLowerCase());
            }
        });

        const aliases = new Map<string, DDLName>();
        const addAlias = (name: string, source: DDLName) => {
            aliases.set(name, source);
            // "User" and user can be two tables
            const other = name.toLowerCase();
            if (!aliases.has(other)) aliases.set(other, source);
        };
        /** Those a column without a qualifier can come from */
        const mainSources: DDLName[] = [];
        /** For every open parenthesis whether it holds a query */
        const nesting: boolean[] = [];
        let selectStart = -1;
        let selectEnd = query.length;
        for (let i = 0; i < query.length; i++) {
            const { upper } = query[i];
            const depth = nesting.length;
            if (upper === '(') {
                nesting.push(['SELECT', 'WITH'].includes(query[i + 1]?.upper));
            } else if (upper === ')') nesting.pop();
            else if (depth === 0 && selectStart === -1 && upper === 'SELECT') {
                selectStart = i + 1;
            } else if (
                depth === 0 &&
                selectStart !== -1 &&
                selectEnd === query.length &&
                upper === 'FROM'
            ) {
                selectEnd = i;
            }

            if (upper !== 'FROM' && upper !== 'JOIN') continue;
            const sourceReader = reader.sub(query.slice(i + 1));
            // pg_dump writes FROM ((a JOIN b ON ...) JOIN c ON ...)
            while (sourceReader.accept('('));
            const isQuery = sourceReader.is('SELECT');
            const source = this.parseName(sourceReader);
            if (
                !source ||
                isQuery ||
                commonTables.has(source.name.toLowerCase())
            ) {
                continue;
            }
            const known = view.sources.find(
                ({ parts }) => parts.join('.') === source.parts.join('.')
            );
            if (!known) view.sources.push(source);
            if (!nesting.includes(true)) mainSources.push(known ?? source);
            addAlias(source.name, known ?? source);
            sourceReader.accept('AS');
            const alias = sourceReader.peek();
            if (
                alias &&
                (alias.type === 'quoted' ||
                    (alias.type === 'word' && !QUERY_KEYWORDS.has(alias.upper)))
            ) {
                addAlias(alias.value, known ?? source);
            }
        }

        if (selectStart === -1) return;
        let selected = query.slice(selectStart, selectEnd);
        if (['DISTINCT', 'ALL'].includes(selected[0]?.upper)) {
            selected = selected.slice(1);
        }
        const isName = (token: Token | undefined) =>
            token?.type === 'word' || token?.type === 'quoted';
        const sourcesOf = (qualifier: Token | undefined) => {
            if (!qualifier) return mainSources;
            const { value } = qualifier;
            const source =
                aliases.get(value) ?? aliases.get(value.toLowerCase());
            return source ? [source] : [];
        };
        let unnamed = 0;
        const found: DDLColumn[] = [];
        const named = view.columns;
        const parts = splitByComma(selected);
        if (
            // CockroachDB also names the hidden key of a materialized view
            this.databaseType === DatabaseType.COCKROACHDB &&
            named.length === parts.length + 1 &&
            named[named.length - 1].name === 'rowid'
        ) {
            named.pop();
        }
        parts.forEach((part, index) => {
            const last = part[part.length - 1];
            const base = (name: string, from?: DDLColumn['from']) => {
                if (named.length === 0) {
                    found.push({ ...createColumn(name, last.line), from });
                } else if (
                    // CREATE VIEW v (a, b) AS SELECT x, y
                    named.length === parts.length &&
                    !named[index].type &&
                    name !== '*'
                ) {
                    named[index].from = from;
                }
            };

            // [qualifier .] (column | *) [[AS] alias]
            const hasAlias =
                part.length >= 2 &&
                isName(last) &&
                (isName(part[part.length - 2]) ||
                    part[part.length - 2].upper === '*') &&
                part[part.length - 2].upper !== '.';
            const expression = hasAlias
                ? part.slice(0, part[part.length - 2].upper === 'AS' ? -2 : -1)
                : part;
            const reference =
                expression.length === 1
                    ? { qualifier: undefined, column: expression[0] }
                    : expression.length === 3 && expression[1].upper === '.'
                      ? { qualifier: expression[0], column: expression[2] }
                      : undefined;
            const from =
                reference &&
                (isName(reference.column) || reference.column.upper === '*')
                    ? {
                          sources: sourcesOf(reference.qualifier),
                          column: reference.column.value,
                      }
                    : undefined;

            if (from?.column === '*' && !hasAlias) {
                base('*', from);
            } else if (!isName(last) || last.upper === 'END') {
                unnamed++;
            } else {
                base(last.value, from);
            }
        });
        if (named.length > 0) return;
        view.columns = found;
        if (unnamed > 0) {
            this.warn(
                `Line ${view.line}: ${unnamed} column${unnamed === 1 ? '' : 's'} of view "${view.name.name}" could not be named (an expression without alias)`
            );
        }
    }

    private parseIndex(reader: TokenReader, modifiers: Set<string>) {
        reader.accept('CONCURRENTLY');
        reader.accept('IF', 'NOT', 'EXISTS');
        const name = reader.is('ON') ? undefined : this.parseName(reader)?.name;
        while (!reader.done && !reader.accept('ON')) reader.next();
        reader.accept('ONLY');
        const tableName = this.parseObjectName(reader);
        const table = tableName && this.findTable(tableName);
        if (!table) return;

        const kind = [...modifiers].find((word) => word in INDEX_KINDS);
        let type = kind && INDEX_KINDS[kind];
        if (reader.accept('USING')) type = reader.identifier()?.toLowerCase();
        this.addIndex(reader, table, {
            name,
            unique: modifiers.has('UNIQUE'),
            type,
        });
    }

    private parseAlter(reader: TokenReader) {
        reader.accept('IF', 'EXISTS');
        reader.accept('ONLY');
        const line = reader.line;
        const name = this.parseObjectName(reader);
        if (!name) return;
        if (reader.accept('ON', 'CLUSTER')) reader.next();

        const table = this.findTable(name);
        if (reader.accept('ATTACH', 'PARTITION')) {
            const partition = this.parseObjectName(reader);
            const child = partition && this.findTable(partition);
            if (child) {
                this.removeTable(child);
                this.skipPartition(name);
            }
            return;
        }
        // Foreign keys are still collected for tables that another parser may
        // have understood
        const known = table ?? createTable(name, line);

        let isAdding = false;
        splitByComma(reader.rest()).forEach((tokens) => {
            const action = reader.sub(tokens);
            // T-SQL: WITH CHECK ADD CONSTRAINT ...
            if (!action.accept('WITH', 'CHECK')) {
                action.accept('WITH', 'NOCHECK');
            }
            const isAdd = action.accept('ADD');
            // "ADD a int, b int" repeats the verb implicitly
            isAdding = isAdd || (isAdding && !action.isAny(ALTER_ACTIONS));
            if (isAdding) {
                this.parseAdd(action, known);
            } else if (
                action.accept('SET', 'OPTIONS') ||
                action.accept('SET', 'COMMENT') ||
                action.accept('MODIFY', 'COMMENT')
            ) {
                const options = action.group();
                action.accept('=');
                known.comment = options
                    ? this.description(action.sub(options))
                    : action.next()?.value;
            } else if (action.accept('ALTER')) {
                action.accept('COLUMN');
                this.alterColumn(action, known);
            } else if (action.accept('COMMENT', 'COLUMN')) {
                action.accept('IF', 'EXISTS');
                const column = this.findColumn(known, action.identifier());
                if (column) column.comment = action.next()?.value;
            } else if (action.accept('MODIFY') || action.accept('CHANGE')) {
                const isRename = action.peek(-1)!.upper === 'CHANGE';
                action.accept('COLUMN');
                action.accept('IF', 'EXISTS');
                // Oracle groups its changes: MODIFY (a NUMBER, b DATE)
                const group = isRename ? undefined : action.group();
                (group ? splitByComma(group) : [action.rest()]).forEach(
                    (part) =>
                        this.redefineColumn(action.sub(part), known, isRename)
                );
            } else if (action.accept('DROP')) {
                this.parseDropAction(action, known);
            } else if (action.accept('RENAME')) {
                this.parseRename(action, known);
            } else if (action.accept('CLUSTER', 'BY')) {
                known.droppedClauses.push('CLUSTER BY');
            }
        });
    }

    private findColumn(
        table: DDLTable,
        name: string | undefined
    ): DDLColumn | undefined {
        return findByName(table.columns, name);
    }

    private hasColumn(table: DDLTable, name: string): boolean {
        const found = this.findColumn(table, name);
        return (
            found !== undefined &&
            (found.name === name || !hasCaseSensitiveColumns(this.databaseType))
        );
    }

    private alterColumn(action: TokenReader, table: DDLTable) {
        action.accept('IF', 'EXISTS');
        const column = this.findColumn(table, action.identifier());
        if (!column) return;

        if (action.accept('SET', 'OPTIONS')) {
            column.comment = this.description(action.sub(action.group() ?? []));
        } else if (action.accept('SET', 'NOT', 'NULL')) {
            column.nullable = false;
        } else if (action.accept('DROP', 'NOT', 'NULL')) {
            column.nullable = true;
        } else if (action.accept('SET', 'DEFAULT')) {
            if (!action.done) {
                column.default = this.defaultValue(
                    action.expression(() => false)
                );
            }
        } else if (action.accept('DROP', 'DEFAULT')) {
            column.default = undefined;
        } else if (action.accept('ADD', 'GENERATED')) {
            column.increment = true;
        } else if (
            action.accept('COMMENT') ||
            action.peek()?.type === 'string'
        ) {
            column.comment = action.next()?.value;
        } else if (
            action.accept('TYPE') ||
            action.accept('SET', 'DATA', 'TYPE') ||
            this.databaseType === DatabaseType.SQL_SERVER
        ) {
            const changed = createColumn(column.name, column.line);
            this.parseType(action, changed);
            if (!changed.type) return;
            Object.assign(column, {
                type: changed.type,
                baseType: changed.baseType,
                typeArgs: changed.typeArgs,
                typeName: changed.typeName,
                isArray: changed.isArray,
            });
            if (action.accept('NOT', 'NULL')) column.nullable = false;
            else if (action.accept('NULL')) column.nullable = true;
        }
    }

    /** MODIFY column definition, or CHANGE old_name column definition */
    private redefineColumn(
        reader: TokenReader,
        table: DDLTable,
        isRename: boolean
    ) {
        if (['SET', 'DROP', 'TYPE'].includes(reader.peek(1)?.upper ?? '')) {
            this.alterColumn(reader, table);
            return;
        }
        const oldName = isRename ? reader.identifier() : reader.peek()?.value;
        const previous = this.findColumn(table, oldName);
        const column = this.parseColumn(reader, table);
        if (!previous || !column) return;

        const replacesAll = isMySQLFamily(this.databaseType);
        const { name } = previous;
        Object.assign(previous, {
            // MySQL replaces the whole definition, the others only what is given
            ...(replacesAll
                ? column
                : Object.fromEntries(
                      Object.entries(column).filter(([, value]) => value)
                  )),
            ...(column.nullable === undefined && !replacesAll
                ? {}
                : { nullable: column.nullable }),
            name,
            line: previous.line,
            // Keys are separate from the definition
            primaryKey: previous.primaryKey || column.primaryKey,
            unique: previous.unique || column.unique,
        });
        this.renameColumn(table, name, column.name);
        this.placeColumn(table, previous);
    }

    /** ADD and MODIFY may end with FIRST or AFTER other_column */
    private placeColumn(table: DDLTable, column: DDLColumn) {
        if (column.after === undefined) return;
        const others = table.columns.filter((other) => other !== column);
        const position = others.findIndex((other) =>
            sameText(other.name, column.after ?? undefined)
        );
        others.splice(position + 1, 0, column);
        table.columns = others;
    }

    private parseRename(action: TokenReader, table: DDLTable) {
        if (action.accept('COLUMN')) {
            action.accept('IF', 'EXISTS');
            const from = action.identifier();
            action.accept('TO');
            const to = action.identifier();
            if (from && to) this.renameColumn(table, from, to);
            return;
        }
        if (action.is('INDEX') || action.is('KEY') || action.is('CONSTRAINT')) {
            return;
        }
        if (!action.accept('TO')) action.accept('AS');
        const newName = this.parseName(action);
        if (!newName || !this.result.tables.includes(table)) return;
        if (action.accept('TO')) {
            // The word COLUMN is optional
            const to = action.identifier();
            if (to) this.renameColumn(table, newName.name, to);
            return;
        }

        this.renameTable(table, newName);
    }

    /** MySQL: RENAME TABLE a TO b, c TO d */
    private parseRenameTables(reader: TokenReader) {
        do {
            const from = this.parseObjectName(reader);
            const table = from && this.findTable(from);
            if (!reader.accept('TO')) return;
            const to = this.parseName(reader);
            if (table && to) this.renameTable(table, to);
        } while (reader.accept(','));
    }

    private renameTable(table: DDLTable, newName: DDLName) {
        const oldName = table.name;
        this.result.removedTables.push(oldName);
        table.name = splitPath(
            [newName.schema ?? oldName.schema, newName.name].filter(
                (part): part is string => Boolean(part)
            )
        );
        this.result.foreignKeys.forEach((foreignKey) => {
            if (sameName(foreignKey.table, oldName)) {
                foreignKey.table = table.name;
            }
            if (sameName(foreignKey.referencedTable, oldName)) {
                foreignKey.referencedTable = table.name;
            }
        });
    }

    private renameColumn(table: DDLTable, from: string, to: string) {
        const column = this.findColumn(table, from);
        if (!column || from === to) return;
        const rename = (names: string[]) =>
            names.map((name) => (sameText(name, from) ? to : name));

        column.name = to;
        [table.primaryKey, ...table.uniqueKeys, ...table.indexes].forEach(
            (key) => {
                if (key) key.columns = rename(key.columns);
            }
        );
        this.result.foreignKeys.forEach((foreignKey) => {
            if (sameName(foreignKey.table, table.name)) {
                foreignKey.columns = rename(foreignKey.columns);
            }
            if (sameName(foreignKey.referencedTable, table.name)) {
                foreignKey.referencedColumns = rename(
                    foreignKey.referencedColumns
                );
            }
        });
    }

    private parseDropAction(action: TokenReader, table: DDLTable) {
        const { result } = this;
        if (action.accept('CONSTRAINT') || action.accept('FOREIGN', 'KEY')) {
            action.accept('IF', 'EXISTS');
            const name = action.identifier();
            const others = <T extends { name?: string }>(keys: T[]) =>
                keys.filter((key) => !key.name || !sameText(key.name, name));
            result.foreignKeys = result.foreignKeys.filter(
                (foreignKey) =>
                    !foreignKey.name ||
                    !sameText(foreignKey.name, name) ||
                    !sameName(foreignKey.table, table.name)
            );
            table.uniqueKeys = others(table.uniqueKeys);
            if (table.primaryKey && !others([table.primaryKey]).length) {
                table.primaryKey = undefined;
            }
            return;
        }
        if (action.accept('INDEX') || action.accept('KEY')) {
            const name = action.identifier();
            table.indexes = table.indexes.filter(
                (index) => !sameText(index.name, name)
            );
            return;
        }
        if (action.accept('PRIMARY', 'KEY')) {
            table.primaryKey = undefined;
            table.columns.forEach((column) => (column.primaryKey = false));
            return;
        }
        if (action.is('PARTITION') || action.is('CHECK')) return;

        action.accept('COLUMN');
        action.accept('IF', 'EXISTS');
        const group = action.group();
        const names = group
            ? this.columnNames(action.sub(group))
            : [action.identifier()];
        names.forEach((name) => {
            const uses = (columns: string[]) =>
                columns.some((column) => sameText(column, name));
            table.columns = table.columns.filter(
                (column) => !sameText(column.name, name)
            );
            table.indexes = table.indexes.filter(
                (index) => !uses(index.columns)
            );
            table.uniqueKeys = table.uniqueKeys.filter(
                (key) => !uses(key.columns)
            );
            result.foreignKeys = result.foreignKeys.filter(
                (foreignKey) =>
                    !sameName(foreignKey.table, table.name) ||
                    !uses(foreignKey.columns)
            );
        });
    }

    private parseAdd(action: TokenReader, table: DDLTable) {
        if (this.parseConstraint(action, table)) return;
        // Oracle and Snowflake group several definitions: ADD (a int, b int)
        const group = action.group();
        if (group) {
            splitByComma(group).forEach((part) =>
                this.parseTableElement(action.sub(part), table)
            );
            return;
        }
        action.accept('COLUMN');
        action.accept('IF', 'NOT', 'EXISTS');
        const column = this.parseColumn(action, table);
        if (column?.type && !this.hasColumn(table, column.name)) {
            table.columns.push(column);
            this.placeColumn(table, column);
        }
    }

    /** EXEC sp_addextendedproperty 'MS_Description', 'text', 'SCHEMA', ... */
    private parseExtendedProperty(reader: TokenReader) {
        if (reader.accept('SYS')) reader.accept('.');
        if (!reader.accept('SP_ADDEXTENDEDPROPERTY')) return;
        const names = [
            'NAME',
            'VALUE',
            'LEVEL0TYPE',
            'LEVEL0NAME',
            'LEVEL1TYPE',
            'LEVEL1NAME',
            'LEVEL2TYPE',
            'LEVEL2NAME',
        ];
        const values: Record<string, string | undefined> = {};
        splitByComma(reader.rest()).forEach((part, index) => {
            const isNamed = part[1]?.upper === '=';
            const name = isNamed ? part[0].upper.slice(1) : names[index];
            values[name] = part[isNamed ? 2 : 0]?.value;
        });
        const table = values.LEVEL1NAME;
        const isColumn = values.LEVEL2TYPE?.toUpperCase() === 'COLUMN';
        if (
            values.NAME !== 'MS_Description' ||
            values.VALUE === undefined ||
            !table ||
            (values.LEVEL2TYPE && !isColumn)
        ) {
            return;
        }
        this.result.comments.push({
            target: isColumn ? 'column' : 'table',
            path: [
                values.LEVEL0NAME,
                table,
                isColumn ? values.LEVEL2NAME : undefined,
            ].filter((part): part is string => Boolean(part)),
            text: values.VALUE,
        });
    }

    private parseComment(reader: TokenReader) {
        reader.accept('IF', 'EXISTS');
        if (!reader.accept('ON')) return;
        reader.accept('IF', 'EXISTS');
        reader.accept('MATERIALIZED');
        const kind = reader.next()?.upper;
        const target =
            kind === 'COLUMN'
                ? 'column'
                : kind === 'TABLE' || kind === 'VIEW'
                  ? 'table'
                  : undefined;
        const name = this.parseName(reader);
        if (!target || !name || !reader.accept('IS')) return;
        const text = reader.next();
        if (text?.type === 'string') {
            const isUnqualified =
                name.parts.length === (target === 'column' ? 2 : 1);
            this.result.comments.push({
                target,
                path:
                    isUnqualified && this.currentSchema
                        ? [this.currentSchema, ...name.parts]
                        : name.parts,
                text: text.value,
            });
        }
    }
}

export const parseDDL = (
    sql: string,
    databaseType: DatabaseType
): DDLParseResult => new DDLParser(sql, databaseType).parse();

/** Reads a column from its parts, as a database catalog gives them */
export const readCatalogColumn = (
    databaseType: DatabaseType,
    ...parts: Parameters<DDLParser['readColumn']>
): DDLColumn => new DDLParser('', databaseType).readColumn(...parts);
