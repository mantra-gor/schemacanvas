import { DatabaseType } from '@/lib/domain/database-type';
import type { CanonicalType } from './canonical-types';
import {
    dialectLabels,
    dialectRules,
    isMySQLFamily,
    isPostgresFamily,
} from './dialects';
import { quoteIdentifier, quoteLiteral } from './identifiers';
import {
    joinTokens,
    tokenizeExpression,
    withoutSpaces,
    type Token,
} from './tokenizer';

export interface ColumnRef {
    /** Final column name in the target. */
    name: string;
    type: CanonicalType;
}

export interface ExpressionContext {
    source: DatabaseType;
    target: DatabaseType;
    /** Columns of the table, keyed by their name in the diagram. */
    columns: Map<string, ColumnRef>;
}

export type TranslateResult = { sql: string } | { error: string };

const KEYWORDS = new Set([
    'and',
    'or',
    'not',
    'null',
    'is',
    'in',
    'like',
    'between',
    'case',
    'when',
    'then',
    'else',
    'end',
    'escape',
    'true',
    'false',
]);

const COMPARISON = new Set(['=', '<>', '!=', '<', '>', '<=', '>=']);

const PORTABLE_FUNCTIONS: Record<
    string,
    Partial<Record<DatabaseType, string>>
> = {
    length: {
        [DatabaseType.MYSQL]: 'CHAR_LENGTH',
        [DatabaseType.MARIADB]: 'CHAR_LENGTH',
        [DatabaseType.SQL_SERVER]: 'LEN',
        [DatabaseType.CLICKHOUSE]: 'lengthUTF8',
        [DatabaseType.GENERIC]: 'CHAR_LENGTH',
    },
    lower: { [DatabaseType.CLICKHOUSE]: 'lower' },
    upper: { [DatabaseType.CLICKHOUSE]: 'upper' },
    abs: { [DatabaseType.CLICKHOUSE]: 'abs' },
    round: { [DatabaseType.CLICKHOUSE]: 'round' },
    floor: { [DatabaseType.CLICKHOUSE]: 'floor' },
    ceil: {
        [DatabaseType.SQL_SERVER]: 'CEILING',
        [DatabaseType.CLICKHOUSE]: 'ceil',
    },
    coalesce: { [DatabaseType.CLICKHOUSE]: 'coalesce' },
    nullif: { [DatabaseType.CLICKHOUSE]: 'nullIf' },
    trim: { [DatabaseType.CLICKHOUSE]: 'trimBoth' },
};

const FUNCTION_ALIASES: Record<string, string> = {
    char_length: 'length',
    character_length: 'length',
    len: 'length',
    lengthutf8: 'length',
    ceiling: 'ceil',
    ifnull: 'coalesce',
    nvl: 'coalesce',
};

const nextSolid = (tokens: Token[], index: number): Token | undefined =>
    tokens.slice(index + 1).find((token) => token.kind !== 'space');
const previousSolid = (tokens: Token[], index: number): Token | undefined =>
    tokens
        .slice(0, index)
        .reverse()
        .find((token) => token.kind !== 'space');

const MULTIWORD_TYPE_TAILS = new Set([
    'varying',
    'precision',
    'with',
    'without',
    'time',
    'zone',
]);

/** Removes PostgreSQL `::type` casts, which carry no meaning elsewhere. */
export const stripCasts = (tokens: Token[]): Token[] => {
    const result: Token[] = [];
    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];
        if (token.kind !== 'operator' || token.raw !== '::') {
            result.push(token);
            continue;
        }
        let j = i + 1;
        while (tokens[j]?.kind === 'space') j++;
        // type name, possibly schema-qualified and multi-word
        while (
            tokens[j] &&
            (tokens[j].kind === 'word' ||
                tokens[j].kind === 'identifier' ||
                tokens[j].raw === '.' ||
                (tokens[j].kind === 'space' &&
                    tokens[j + 1]?.kind === 'word' &&
                    MULTIWORD_TYPE_TAILS.has(tokens[j + 1].raw.toLowerCase())))
        ) {
            j++;
        }
        if (tokens[j]?.raw === '(') {
            let depth = 0;
            for (; j < tokens.length; j++) {
                if (tokens[j].raw === '(') depth++;
                if (tokens[j].raw === ')' && --depth === 0) {
                    j++;
                    break;
                }
            }
        }
        while (tokens[j]?.raw === '[' && tokens[j + 1]?.raw === ']') j += 2;
        i = j - 1;
    }
    return result;
};

/** Removes parentheses that wrap the whole expression. */
export const unwrapParentheses = (tokens: Token[]): Token[] => {
    let current = withoutSpacesAtEdges(tokens);
    while (current.length >= 2 && current[0].raw === '(') {
        let depth = 0;
        let closesAtEnd = false;
        for (let i = 0; i < current.length; i++) {
            if (current[i].raw === '(') depth++;
            if (current[i].raw === ')') depth--;
            if (depth === 0) {
                closesAtEnd = i === current.length - 1;
                break;
            }
        }
        if (!closesAtEnd) break;
        current = withoutSpacesAtEdges(current.slice(1, -1));
    }
    return current;
};

const withoutSpacesAtEdges = (tokens: Token[]): Token[] => {
    let start = 0;
    let end = tokens.length;
    while (start < end && tokens[start].kind === 'space') start++;
    while (end > start && tokens[end - 1].kind === 'space') end--;
    return tokens.slice(start, end);
};

const findColumn = (
    ctx: ExpressionContext,
    name: string,
    exact: boolean
): ColumnRef | undefined => {
    const found = ctx.columns.get(name);
    if (found || exact) return found;
    const lower = name.toLowerCase();
    return Array.from(ctx.columns.entries()).find(
        ([key]) => key.toLowerCase() === lower
    )?.[1];
};

/** `x = ANY (ARRAY['a', 'b'])` and `x <> ALL (...)` to IN lists. */
const rewriteAnyArray = (tokens: Token[]): Token[] => {
    const solid = withoutSpaces(tokens);
    const out: Token[] = [];
    for (let i = 0; i < solid.length; i++) {
        const token = solid[i];
        const next = solid[i + 1];
        const isAny =
            next?.kind === 'word' &&
            ((token.raw === '=' && next.raw.toLowerCase() === 'any') ||
                ((token.raw === '<>' || token.raw === '!=') &&
                    next.raw.toLowerCase() === 'all'));
        if (!isAny || solid[i + 2]?.raw !== '(') {
            out.push(token);
            continue;
        }
        let depth = 0;
        let end = i + 2;
        for (; end < solid.length; end++) {
            if (solid[end].raw === '(' || solid[end].raw === '[') depth++;
            if (solid[end].raw === ')' || solid[end].raw === ']') depth--;
            if (depth === 0) break;
        }
        const inner = solid
            .slice(i + 3, end)
            .filter(
                (t) =>
                    !['(', ')', '[', ']'].includes(t.raw) &&
                    t.raw.toLowerCase() !== 'array'
            );
        const isList = inner.every(
            (t, index) =>
                (index % 2 === 0 &&
                    (t.kind === 'string' || t.kind === 'number')) ||
                (index % 2 === 1 && t.raw === ',')
        );
        if (!isList || inner.length === 0) {
            out.push(token);
            continue;
        }
        const space: Token = { kind: 'space', raw: ' ' };
        if (token.raw !== '=') {
            out.push({ kind: 'word', raw: 'NOT' }, space);
        }
        out.push(
            { kind: 'word', raw: 'IN' },
            space,
            { kind: 'operator', raw: '(' },
            ...inner.flatMap((t) => (t.raw === ',' ? [t, space] : [t])),
            { kind: 'operator', raw: ')' }
        );
        i = end;
    }
    return out.flatMap((token, index) =>
        index === 0 ||
        token.raw === ',' ||
        token.raw === ')' ||
        out[index - 1].raw === '(' ||
        out[index - 1].kind === 'space' ||
        token.kind === 'space'
            ? [token]
            : [{ kind: 'space', raw: ' ' } as Token, token]
    );
};

const ALLOWED_OPERATORS = new Set([
    '(',
    ')',
    ',',
    '+',
    '-',
    '*',
    '/',
    '%',
    '=',
    '<>',
    '!=',
    '<',
    '>',
    '<=',
    '>=',
    '||',
    '.',
]);

/**
 * Re-emits an expression for the target. With the same dialect, only names
 * are re-quoted; across dialects only portable syntax is kept.
 */
export const translateExpression = (
    text: string,
    ctx: ExpressionContext
): TranslateResult => {
    const { source, target } = ctx;
    const tokenized = tokenizeExpression(text, source, {
        isColumn: (name) => Boolean(findColumn(ctx, name, true)),
    });
    if (!tokenized) {
        return {
            error: 'it is not a single self-contained SQL expression',
        };
    }
    const same = source === target;
    const tokens = same
        ? withoutSpacesAtEdges(tokenized)
        : rewriteAnyArray(stripCasts(tokenized));
    const rules = dialectRules[target];
    const out: string[] = [];

    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];
        const next = nextSolid(tokens, i);
        const previous = previousSolid(tokens, i);
        const lower = token.raw.toLowerCase();

        if (token.kind === 'space') {
            out.push(' ');
            continue;
        }
        if (token.kind === 'string') {
            out.push(same ? token.raw : quoteLiteral(target, token.value));
            continue;
        }
        if (token.kind === 'number') {
            out.push(token.raw);
            continue;
        }
        if (token.kind === 'binary') {
            if (!same) return { error: 'binary literals are not portable' };
            out.push(token.raw);
            continue;
        }

        const isName =
            token.kind === 'identifier' ||
            (token.kind === 'word' &&
                next?.raw !== '(' &&
                previous?.raw !== '.' &&
                next?.raw !== '.' &&
                !KEYWORDS.has(lower));
        if (isName) {
            const column = findColumn(
                ctx,
                token.kind === 'identifier' ? token.value : token.raw,
                token.kind === 'identifier'
            );
            if (column) {
                if (
                    !same &&
                    !rules.booleanLiterals &&
                    column.type.kind === 'boolean' &&
                    !COMPARISON.has(next?.raw ?? '') &&
                    !COMPARISON.has(previous?.raw ?? '') &&
                    next?.raw.toLowerCase() !== 'in'
                ) {
                    return {
                        error: `${dialectLabels[target]} cannot use a boolean column as a condition`,
                    };
                }
                out.push(quoteIdentifier(target, column.name));
                continue;
            }
            if (same) {
                out.push(token.raw);
                continue;
            }
            return {
                error: `${token.kind === 'identifier' ? token.value : token.raw} is not a column of this table`,
            };
        }

        if (token.kind === 'word') {
            if (same) {
                out.push(token.raw);
                continue;
            }
            if (lower === 'true' || lower === 'false') {
                if (previous?.raw.toLowerCase() === 'is') {
                    if (!rules.booleanLiterals) {
                        return { error: 'IS TRUE / IS FALSE is not supported' };
                    }
                }
                out.push(
                    rules.booleanLiterals
                        ? lower.toUpperCase()
                        : lower === 'true'
                          ? '1'
                          : '0'
                );
                continue;
            }
            if (KEYWORDS.has(lower)) {
                out.push(lower.toUpperCase());
                continue;
            }
            const portable = FUNCTION_ALIASES[lower] ?? lower;
            if (next?.raw === '(' && PORTABLE_FUNCTIONS[portable]) {
                out.push(
                    PORTABLE_FUNCTIONS[portable][target] ??
                        portable.toUpperCase()
                );
                continue;
            }
            return {
                error: `${token.raw} may not exist in ${dialectLabels[target]}`,
            };
        }

        // operators
        if (same) {
            out.push(token.raw);
            continue;
        }
        if (!ALLOWED_OPERATORS.has(token.raw)) {
            return { error: `the operator ${token.raw} is not portable` };
        }
        if (
            token.raw === '||' &&
            (isMySQLFamily(target) || target === DatabaseType.SQL_SERVER)
        ) {
            return { error: `${dialectLabels[target]} has no || operator` };
        }
        if (token.raw === '%' && target === DatabaseType.ORACLE) {
            return { error: 'Oracle has no % operator' };
        }
        if (token.raw === '.') {
            return { error: 'qualified names are not portable' };
        }
        out.push(token.raw === '!=' ? '<>' : token.raw);
    }

    const sql = out.join('').replace(/\s+/g, ' ').trim();
    return sql ? { sql } : { error: 'it is empty' };
};

// Defaults

export type DefaultValue =
    | { kind: 'none' }
    | { kind: 'unsafe' }
    | { kind: 'null' }
    | { kind: 'number'; value: string }
    | { kind: 'string'; value: string; bare?: boolean }
    /** b'101' or x'0F' */
    | { kind: 'binary'; digits: string; base: 2 | 16 }
    | { kind: 'boolean'; value: boolean }
    | { kind: 'now'; utc?: boolean }
    | { kind: 'currentDate' }
    | { kind: 'currentTime' }
    | { kind: 'uuid' }
    | { kind: 'user' }
    | { kind: 'sequence'; name: string }
    | { kind: 'identity' }
    | { kind: 'emptyArray' }
    | { kind: 'expression'; text: string };

const NOW = new Set([
    'now',
    'current_timestamp',
    'getdate',
    'sysdatetime',
    'sysdatetimeoffset',
    'transaction_timestamp',
    'statement_timestamp',
    'clock_timestamp',
    'now64',
    'current_datetime',
    'systimestamp',
    'localtimestamp',
    'sysdate',
    'getutcdate',
    'sysutcdatetime',
    'utc_timestamp',
]);
const UTC_NOW = new Set(['getutcdate', 'sysutcdatetime', 'utc_timestamp']);
const CURRENT_DATE = new Set(['current_date', 'curdate', 'today']);
const CURRENT_TIME = new Set(['current_time', 'curtime', 'localtime']);
const UUID = new Set([
    'gen_random_uuid',
    'uuid_generate_v4',
    'uuid_generate_v1',
    'uuid_generate_v1mc',
    'uuidv4',
    'uuidv7',
    'uuid',
    'newid',
    'newsequentialid',
    'sys_guid',
    'generateuuidv4',
    'generate_uuid',
    'uuid_string',
    'random_uuid',
]);
const USER = new Set([
    'current_user',
    'session_user',
    'user',
    'suser_sname',
    'system_user',
    'currentuser',
]);
/** The others read `DEFAULT user` as a name, so the text was meant */
const HAS_USER = new Set([
    DatabaseType.POSTGRESQL,
    DatabaseType.COCKROACHDB,
    DatabaseType.ORACLE,
    DatabaseType.SQL_SERVER,
]);
/** These are functions without parentheses; `now` alone is not */
const FUNCTIONS_WITHOUT_PARENTHESES =
    /^(current_\w+|local\w+|session_user|system_user|user|sysdate|systimestamp)$/i;
const TRUE_WORDS = /^(t|true|y|yes|on|1)$/i;
const FALSE_WORDS = /^(f|false|n|no|off|0)$/i;

/** Somebody typed `now` or `uuid` and meant the function */
export const isBareFunctionName = (text: string): boolean => {
    const word = text.trim().toLowerCase();
    return (
        [NOW, CURRENT_DATE, CURRENT_TIME, UUID, USER].some((names) =>
            names.has(word)
        ) && !FUNCTIONS_WITHOUT_PARENTHESES.test(word)
    );
};

/**
 * Older diagram files hold texts whose quotes were
 * escaped twice (`''free''`, `'''free''`) or the way MySQL does it (`\'`).
 * No database accepts these; everything else is returned as it is.
 */
export const repairQuotes = (text: string, source: DatabaseType): string => {
    if (!/^'.*'$/s.test(text)) return text;
    const tokens = tokenizeExpression(text, source);
    const isBroken =
        !tokens || (tokens.length > 1 && /^''[^']+(?:''[^']+)*''$/.test(text));
    if (!isBroken) return text;

    const inner = text.replace(/^'+|'+$/g, '').replace(/\\'|''/g, "'");
    const quoted = text.replace(/^'+|'+$/g, '').replace(/\\'|''/g, '');
    return quoted.includes("'") ? text : `'${inner.replace(/'/g, "''")}'`;
};

/** The value alone: MySQL can write ON UPDATE CURRENT_TIMESTAMP behind it */
const valueOf = (raw: string): string =>
    raw
        .trim()
        .replace(/^default\s+/i, '')
        .replace(/\s*\bon\s+update\s+\w+\s*(\(\s*\d*\s*\))?$/i, '');

export const parseDefault = (
    raw: string,
    source: DatabaseType
): DefaultValue => {
    const trimmed = repairQuotes(valueOf(raw), source);
    if (!trimmed || /^has default$/i.test(trimmed)) {
        return { kind: 'none' };
    }
    const tokenized = tokenizeExpression(trimmed, source);
    if (!tokenized) {
        return { kind: 'unsafe' };
    }
    let tokens = unwrapParentheses(stripCasts(tokenized));
    // CAST(x AS type)
    const solid = withoutSpaces(tokens);
    if (
        solid[0]?.raw.toLowerCase() === 'cast' &&
        solid[1]?.raw === '(' &&
        solid[solid.length - 1].raw === ')'
    ) {
        const asIndex = solid.findIndex(
            (t, i) => i > 1 && t.raw.toLowerCase() === 'as'
        );
        if (asIndex > 0) {
            tokens = unwrapParentheses(solid.slice(2, asIndex));
        }
    }
    const parts = withoutSpaces(tokens);
    const words = parts.map((t) => t.raw.toLowerCase());
    const text = joinTokens(tokens);
    const first = parts[0];

    if (parts.length === 1) {
        if (first.kind === 'string') {
            return { kind: 'string', value: first.value };
        }
        // A default is never a column, so SQLite reads "x" as a text
        if (first.kind === 'identifier' && first.raw.startsWith('"')) {
            return { kind: 'string', value: first.value };
        }
        if (first.kind === 'number') {
            return { kind: 'number', value: first.raw };
        }
        if (first.kind === 'binary') {
            return { kind: 'binary', digits: first.digits, base: first.base };
        }
        if (first.kind === 'word') {
            const word = words[0];
            if (word === 'null') return { kind: 'null' };
            if (word === 'true' || word === 'false') {
                return { kind: 'boolean', value: word === 'true' };
            }
            if (NOW.has(word)) {
                return { kind: 'now', ...(UTC_NOW.has(word) && { utc: true }) };
            }
            if (CURRENT_DATE.has(word)) return { kind: 'currentDate' };
            if (CURRENT_TIME.has(word)) return { kind: 'currentTime' };
            if (UUID.has(word)) return { kind: 'uuid' };
            if (USER.has(word) && (word !== 'user' || HAS_USER.has(source))) {
                return { kind: 'user' };
            }
            if (/^(identity|auto_?increment)$/.test(word)) {
                return { kind: 'identity' };
            }
            if (/^current_(schema|catalog|role)$/.test(word)) {
                return { kind: 'expression', text };
            }
            return { kind: 'string', value: first.raw, bare: true };
        }
    }

    if (parts.length === 2 && first.raw === '-' && parts[1].kind === 'number') {
        return { kind: 'number', value: `-${parts[1].raw}` };
    }

    // name(...) with a single function call
    if (
        first?.kind === 'word' &&
        parts[1]?.raw === '(' &&
        words.at(-1) === ')'
    ) {
        let depth = 0;
        const closesAtEnd = parts.every((t, i) => {
            if (t.raw === '(') depth++;
            if (t.raw === ')') depth--;
            return depth > 0 || i === 0 || i === parts.length - 1;
        });
        if (closesAtEnd) {
            const name = words[0];
            const args = parts.slice(2, -1);
            const onlyNumbers = args.every(
                (t) => t.kind === 'number' || t.raw === ','
            );
            if (NOW.has(name) && onlyNumbers) {
                return { kind: 'now', ...(UTC_NOW.has(name) && { utc: true }) };
            }
            if (CURRENT_DATE.has(name) && args.length === 0) {
                return { kind: 'currentDate' };
            }
            if (CURRENT_TIME.has(name) && onlyNumbers) {
                return { kind: 'currentTime' };
            }
            if (UUID.has(name) && args.length === 0) return { kind: 'uuid' };
            if (USER.has(name) && args.length === 0) return { kind: 'user' };
            const onlyArg = args.length === 1 ? args[0] : undefined;
            if (
                (name === 'datetime' || name === 'date' || name === 'time') &&
                onlyArg?.kind === 'string' &&
                onlyArg.value.toLowerCase() === 'now'
            ) {
                return name === 'datetime'
                    ? { kind: 'now', utc: true }
                    : name === 'date'
                      ? { kind: 'currentDate' }
                      : { kind: 'currentTime' };
            }
            if (name === 'nextval' && onlyArg?.kind === 'string') {
                return { kind: 'sequence', name: onlyArg.value };
            }
            if (
                name === 'timezone' &&
                args[0]?.kind === 'string' &&
                args[0].value.toLowerCase() === 'utc' &&
                NOW.has(args[2]?.raw.toLowerCase() ?? '')
            ) {
                return { kind: 'now', utc: true };
            }
            if (
                name === 'lower' &&
                words.join('') === 'lower(hex(randomblob(16)))'
            ) {
                return { kind: 'uuid' };
            }
        }
    }

    // ARRAY[] / [] / '{}'
    if (words.join('') === 'array[]' || words.join('') === '[]') {
        return { kind: 'emptyArray' };
    }
    // NEXT VALUE FOR seq, seq.NEXTVAL
    if (words[0] === 'next' && words[1] === 'value' && words[2] === 'for') {
        return { kind: 'sequence', name: joinTokens(parts.slice(3)) };
    }
    if (words.at(-1) === 'nextval' && words.at(-2) === '.') {
        return { kind: 'sequence', name: joinTokens(parts.slice(0, -2)) };
    }
    // now() AT TIME ZONE 'utc'
    if (
        NOW.has(words[0]) &&
        words.slice(-4, -1).join(' ') === 'at time zone' &&
        parts.at(-1)?.kind === 'string'
    ) {
        return { kind: 'now', utc: true };
    }
    return { kind: 'expression', text };
};

export interface DefaultContext extends ExpressionContext {
    /** Canonical type of the column. */
    type: CanonicalType;
    /** Rendered column type in the target. */
    sqlType: string;
    nullable: boolean;
}

export type RenderedDefault =
    | { sql: string; loss?: string }
    | { sql?: undefined; loss: string }
    | { sql?: undefined; loss?: undefined };

const fractionOf = (sqlType: string): number | undefined => {
    const match = sqlType.match(/\((\d+)/);
    return match ? Number(match[1]) : undefined;
};

const needsParenthesesInMySQL = (sqlType: string) =>
    /TEXT|BLOB|JSON|GEOMETRY|POINT|LINESTRING|POLYGON/i.test(sqlType);

const isNumericKind = (type: CanonicalType) =>
    type.kind === 'integer' || type.kind === 'decimal' || type.kind === 'float';

const NUMBER = /^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i;

const nowFor = (ctx: DefaultContext, utc: boolean): string | undefined => {
    const { target, type, sqlType } = ctx;
    const precision = fractionOf(sqlType);
    switch (target) {
        case DatabaseType.POSTGRESQL:
        case DatabaseType.COCKROACHDB:
            return utc ? `timezone('utc', now())` : 'CURRENT_TIMESTAMP';
        case DatabaseType.MYSQL:
        case DatabaseType.MARIADB: {
            const suffix = precision ? `(${precision})` : '';
            if (utc) return `(UTC_TIMESTAMP${suffix || '()'})`;
            return type.kind === 'timestamp'
                ? `CURRENT_TIMESTAMP${suffix}`
                : `(CURRENT_TIMESTAMP${suffix})`;
        }
        case DatabaseType.SQL_SERVER:
            if (utc) return 'SYSUTCDATETIME()';
            return type.kind === 'timestamp' && type.tz
                ? 'SYSDATETIMEOFFSET()'
                : 'GETDATE()';
        case DatabaseType.ORACLE:
            return utc ? 'SYS_EXTRACT_UTC(SYSTIMESTAMP)' : 'CURRENT_TIMESTAMP';
        case DatabaseType.CLICKHOUSE:
            if (/^DateTime64\((\d+)/.test(sqlType)) {
                return `now64(${fractionOf(sqlType)})`;
            }
            return 'now()';
        case DatabaseType.SNOWFLAKE:
            return utc ? 'SYSDATE()' : 'CURRENT_TIMESTAMP()';
        case DatabaseType.BIGQUERY:
            return sqlType === 'DATETIME'
                ? 'CURRENT_DATETIME()'
                : 'CURRENT_TIMESTAMP()';
        default:
            return 'CURRENT_TIMESTAMP';
    }
};

const currentDateFor = (target: DatabaseType): string =>
    ({
        [DatabaseType.MYSQL]: '(CURRENT_DATE)',
        [DatabaseType.MARIADB]: '(CURRENT_DATE)',
        [DatabaseType.SQL_SERVER]: 'CAST(GETDATE() AS DATE)',
        [DatabaseType.ORACLE]: 'TRUNC(SYSDATE)',
        [DatabaseType.CLICKHOUSE]: 'today()',
        [DatabaseType.SNOWFLAKE]: 'CURRENT_DATE()',
        [DatabaseType.BIGQUERY]: 'CURRENT_DATE()',
    })[target as string] ?? 'CURRENT_DATE';

const currentTimeFor = (target: DatabaseType): string | undefined =>
    ({
        [DatabaseType.POSTGRESQL]: 'LOCALTIME',
        [DatabaseType.COCKROACHDB]: 'LOCALTIME',
        [DatabaseType.MYSQL]: '(CURRENT_TIME)',
        [DatabaseType.MARIADB]: '(CURRENT_TIME)',
        [DatabaseType.SQL_SERVER]: 'CAST(GETDATE() AS TIME)',
        [DatabaseType.SQLITE]: 'CURRENT_TIME',
        [DatabaseType.SNOWFLAKE]: 'CURRENT_TIME()',
        [DatabaseType.BIGQUERY]: 'CURRENT_TIME()',
        [DatabaseType.GENERIC]: 'CURRENT_TIME',
    })[target as string];

const SQLITE_UUID_V4 =
    "(lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-' || substr('89ab', abs(random()) % 4 + 1, 1) || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6))))";

/** The 16 bytes of a UUID, as Oracle's SYS_GUID() returns them */
const binaryUuidFor = (target: DatabaseType): string | undefined =>
    ({
        [DatabaseType.POSTGRESQL]: 'uuid_send(gen_random_uuid())',
        [DatabaseType.COCKROACHDB]: 'gen_random_uuid()::BYTES',
        [DatabaseType.MYSQL]: "(UNHEX(REPLACE(UUID(), '-', '')))",
        [DatabaseType.MARIADB]: "(UNHEX(REPLACE(UUID(), '-', '')))",
        [DatabaseType.SQL_SERVER]: 'CAST(NEWID() AS VARBINARY(16))',
        [DatabaseType.SQLITE]: '(randomblob(16))',
        [DatabaseType.ORACLE]: 'SYS_GUID()',
        [DatabaseType.CLICKHOUSE]:
            'UUIDStringToNum(toString(generateUUIDv4()))',
    })[target as string];

const uuidFor = (ctx: DefaultContext): string | undefined => {
    if (ctx.type.kind === 'binary') return binaryUuidFor(ctx.target);
    switch (ctx.target) {
        case DatabaseType.POSTGRESQL:
        case DatabaseType.COCKROACHDB:
            return 'gen_random_uuid()';
        case DatabaseType.MYSQL:
        case DatabaseType.MARIADB:
            return '(UUID())';
        case DatabaseType.SQL_SERVER:
            return 'NEWID()';
        case DatabaseType.SQLITE:
            return SQLITE_UUID_V4;
        case DatabaseType.ORACLE:
            return /^RAW/.test(ctx.sqlType)
                ? 'SYS_GUID()'
                : `LOWER(REGEXP_REPLACE(RAWTOHEX(SYS_GUID()), '(.{8})(.{4})(.{4})(.{4})(.{12})', '\\1-\\2-\\3-\\4-\\5'))`;
        case DatabaseType.CLICKHOUSE:
            return ctx.sqlType.includes('UUID')
                ? 'generateUUIDv4()'
                : 'toString(generateUUIDv4())';
        case DatabaseType.SNOWFLAKE:
            return 'UUID_STRING()';
        case DatabaseType.BIGQUERY:
            return 'GENERATE_UUID()';
        default:
            return undefined;
    }
};

/** Not every database turns a date into the text of a column by itself */
const asText = <T extends string | undefined>(
    { target, type, sqlType }: DefaultContext,
    sql: T
): T | string => {
    if (!sql || type.kind !== 'string') return sql;
    if (target === DatabaseType.COCKROACHDB) return `${sql}::STRING`;
    if (target === DatabaseType.SNOWFLAKE) return `${sql}::VARCHAR`;
    if (target === DatabaseType.ORACLE && /CLOB/i.test(sqlType)) {
        return `TO_CHAR(${sql})`;
    }
    return sql;
};

const userFor = (target: DatabaseType): string | undefined =>
    ({
        [DatabaseType.POSTGRESQL]: 'CURRENT_USER',
        [DatabaseType.COCKROACHDB]: 'CURRENT_USER',
        [DatabaseType.MYSQL]: '(CURRENT_USER())',
        [DatabaseType.MARIADB]: '(CURRENT_USER())',
        [DatabaseType.SQL_SERVER]: 'SUSER_SNAME()',
        [DatabaseType.ORACLE]: 'USER',
        [DatabaseType.CLICKHOUSE]: 'currentUser()',
        [DatabaseType.SNOWFLAKE]: 'CURRENT_USER()',
        [DatabaseType.BIGQUERY]: 'SESSION_USER()',
        [DatabaseType.GENERIC]: 'CURRENT_USER',
    })[target as string];

const booleanFor = (ctx: DefaultContext, value: boolean): string =>
    ctx.type.kind === 'boolean' &&
    // Oracle 23ai has a real BOOLEAN; older versions get NUMBER(1)
    (dialectRules[ctx.target].booleanLiterals || /^BOOLEAN$/i.test(ctx.sqlType))
        ? value
            ? 'TRUE'
            : 'FALSE'
        : value
          ? '1'
          : '0';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/;

const stringFor = (ctx: DefaultContext, value: string): RenderedDefault => {
    const { target, type, sqlType } = ctx;
    if (isNumericKind(type)) {
        if (NUMBER.test(value.trim())) return { sql: value.trim() };
        // PostgreSQL has 'NaN' and 'Infinity'
        const isSpecial = /^([+-]?inf(inity)?|nan)$/i.test(value.trim());
        if (!isSpecial || !isPostgresFamily(target)) {
            return {
                loss: `the default '${value}' is not a number and was left out`,
            };
        }
    }
    if (type.kind === 'boolean') {
        if (TRUE_WORDS.test(value)) return { sql: booleanFor(ctx, true) };
        if (FALSE_WORDS.test(value)) return { sql: booleanFor(ctx, false) };
        return {
            loss: `the default '${value}' is not a boolean and was left out`,
        };
    }
    if (/^0000-00-00/.test(value) && !isMySQLFamily(target)) {
        return { loss: `the zero date default '${value}' was left out` };
    }
    if (type.kind === 'json') {
        if (target === DatabaseType.SNOWFLAKE) {
            return {
                loss: 'Snowflake cannot use a literal default on VARIANT; the default was left out',
            };
        }
        if (target === DatabaseType.BIGQUERY) {
            return { sql: `JSON ${quoteLiteral(target, value)}` };
        }
    }
    if (type.kind === 'set') {
        const list = setFor(ctx, value ? value.split(',') : []);
        if (list) return list;
    }
    if (type.kind === 'array') {
        if (value.trim() === '{}') {
            return emptyArrayFor(ctx);
        }
        if (
            target !== DatabaseType.POSTGRESQL &&
            target !== DatabaseType.COCKROACHDB
        ) {
            return {
                loss: 'array literal defaults are not portable and were left out',
            };
        }
    }
    if (target === DatabaseType.ORACLE) {
        if (value === '') {
            return ctx.nullable
                ? {
                      sql: "''",
                      loss: 'Oracle stores the empty string default as NULL',
                  }
                : {
                      loss: "Oracle treats '' as NULL, so the empty string default was left out",
                  };
        }
        if (type.kind === 'uuid' && /^[0-9a-f-]{32,36}$/i.test(value)) {
            return {
                sql: `HEXTORAW('${value.replace(/-/g, '').toUpperCase()}')`,
            };
        }
        if (type.kind === 'date' || type.kind === 'timestamp') {
            if (ISO_DATE.test(value) && sqlType === 'DATE')
                return { sql: `DATE '${value}'` };
            if (ISO_DATE.test(value) || ISO_TIMESTAMP.test(value)) {
                return {
                    sql: `TIMESTAMP '${value.replace('T', ' ')}${ISO_DATE.test(value) ? ' 00:00:00' : ''}'`,
                };
            }
            return {
                loss: `the date default '${value}' is not in ISO format and was left out`,
            };
        }
    }
    const literal = quoteLiteral(target, value);
    if (isMySQLFamily(target) && needsParenthesesInMySQL(sqlType)) {
        return { sql: `(${literal})` };
    }
    return { sql: literal };
};

/** The members of a MySQL SET where it is stored as an array */
const setFor = (
    { target, sqlType }: DefaultContext,
    members: string[]
): RenderedDefault | undefined => {
    const list = members.map((member) => quoteLiteral(target, member));
    switch (target) {
        case DatabaseType.POSTGRESQL:
        case DatabaseType.COCKROACHDB:
            return { sql: `ARRAY[${list.join(', ')}]::${sqlType}` };
        case DatabaseType.CLICKHOUSE:
        case DatabaseType.BIGQUERY:
            return { sql: `[${list.join(', ')}]` };
        case DatabaseType.SNOWFLAKE:
            return {
                loss: 'Snowflake cannot use a literal default on ARRAY; the default was left out',
            };
        default:
            return undefined;
    }
};

const toBytes = (hex: string) =>
    hex.length % 2 === 0 ? hex.toUpperCase() : `0${hex.toUpperCase()}`;

/** b'101' and x'0F' in a column of numbers, bits or bytes */
const binaryFor = (
    ctx: DefaultContext,
    { digits, base }: { digits: string; base: 2 | 16 }
): RenderedDefault => {
    const { target, type, sqlType } = ctx;
    const value = BigInt(`${base === 2 ? '0b' : '0x'}${digits || '0'}`);
    if (type.kind === 'boolean') return { sql: booleanFor(ctx, value > 0) };
    if (isNumericKind(type)) return { sql: String(value) };
    if (type.kind === 'bits') {
        const isBits = /^(bit|varbit)\b/i.test(sqlType);
        if (isBits && target !== DatabaseType.SQL_SERVER) {
            const bits =
                base === 2
                    ? digits
                    : value.toString(2).padStart(digits.length * 4, '0');
            // PostgreSQL wants as many bits as the column has
            const length = type.varying ? 0 : (type.length ?? 1);
            // CockroachDB reads b'101' as bytes
            return { sql: `B'${bits.padStart(length, '0')}'` };
        }
        if (isBits || /^(U?INT|NUM)/i.test(sqlType)) {
            return { sql: String(value) };
        }
    }
    const bytes = toBytes(
        base === 16
            ? digits
            : value.toString(16).padStart(Math.ceil(digits.length / 8) * 2, '0')
    );
    switch (target) {
        case DatabaseType.POSTGRESQL:
        case DatabaseType.COCKROACHDB:
            return { sql: `'\\x${bytes}'` };
        case DatabaseType.SQL_SERVER:
            return { sql: `0x${bytes}` };
        case DatabaseType.ORACLE:
            return { sql: `HEXTORAW('${bytes}')` };
        case DatabaseType.CLICKHOUSE:
            return { sql: `unhex('${bytes}')` };
        case DatabaseType.MYSQL:
        case DatabaseType.MARIADB:
            return needsParenthesesInMySQL(sqlType)
                ? { sql: `(x'${bytes}')` }
                : { sql: `x'${bytes}'` };
        case DatabaseType.SQLITE:
            return { sql: `x'${bytes}'` };
        default:
            return {
                loss: `${dialectLabels[target]} has no binary defaults; it was left out`,
            };
    }
};

const emptyArrayFor = (ctx: DefaultContext): RenderedDefault => {
    switch (ctx.target) {
        case DatabaseType.POSTGRESQL:
        case DatabaseType.COCKROACHDB:
            return { sql: "'{}'" };
        case DatabaseType.CLICKHOUSE:
        case DatabaseType.BIGQUERY:
            return { sql: '[]' };
        case DatabaseType.SNOWFLAKE:
            return {
                loss: 'Snowflake cannot use a literal default on ARRAY; the default was left out',
            };
        case DatabaseType.MYSQL:
        case DatabaseType.MARIADB:
            return { sql: "('[]')" };
        default:
            return { sql: quoteLiteral(ctx.target, '[]') };
    }
};

const WRITTEN_KINDS = new Set<DefaultValue['kind']>([
    'binary',
    'now',
    'currentDate',
    'currentTime',
    'uuid',
    'user',
    'expression',
]);

const NOW_WITHOUT_PARENTHESES_IN_MYSQL =
    /^(current_timestamp|now|localtime|localtimestamp)(\s*\(\d*\))?$/i;

/** A literal, a constant or one function call, with or without a cast */
const isSimpleExpression = (tokens: Token[]): boolean => {
    const parts = withoutSpaces(stripCasts(tokens));
    const nameLength = parts.findIndex(
        (token) =>
            token.kind !== 'word' &&
            token.kind !== 'identifier' &&
            token.raw !== '.'
    );
    if (nameLength === -1) {
        return parts.length === 1 || parts[1]?.raw === '.';
    }
    if (nameLength === 0) return parts.length === 1;
    if (parts[nameLength].raw !== '(') {
        // b'0', DATE '2024-01-01'
        return (
            nameLength === 1 &&
            parts.length === 2 &&
            parts[1].kind === 'string' &&
            parts[0].raw.toLowerCase() !== 'not'
        );
    }
    let depth = 0;
    const end = parts.findIndex((token) => {
        if (token.raw === '(') depth++;
        return token.raw === ')' && --depth === 0;
    });
    return end === parts.length - 1;
};

/**
 * In its own database a function or an expression stays what it is, with
 * its casts. It only gets the parentheses the database asks for.
 */
const renderAsWritten = (
    value: DefaultValue,
    ctx: DefaultContext,
    raw: string
): RenderedDefault | undefined => {
    if (!WRITTEN_KINDS.has(value.kind)) return undefined;
    const text = valueOf(raw);
    if (isBareFunctionName(text)) return undefined;
    const translated = translateExpression(text, ctx);
    if ('error' in translated) return undefined;

    const tokens = tokenizeExpression(translated.sql, ctx.target);
    if (!tokens) return undefined;
    const inner = unwrapParentheses(tokens);
    const sql = joinTokens(inner);
    const lastKind = withoutSpaces(inner).at(-1)?.kind;
    const isLiteral =
        (lastKind === 'string' ||
            lastKind === 'number' ||
            lastKind === 'binary') &&
        isSimpleExpression(inner);

    switch (ctx.target) {
        case DatabaseType.MYSQL:
        case DatabaseType.MARIADB: {
            const isAllowed = isLiteral
                ? !needsParenthesesInMySQL(ctx.sqlType)
                : ctx.type.kind === 'timestamp' &&
                  NOW_WITHOUT_PARENTHESES_IN_MYSQL.test(sql);
            return { sql: isAllowed ? sql : `(${sql})` };
        }
        case DatabaseType.SQLITE:
            return {
                sql:
                    isLiteral || /^current_(date|time|timestamp)$/i.test(sql)
                        ? sql
                        : `(${sql})`,
            };
        case DatabaseType.POSTGRESQL:
        case DatabaseType.COCKROACHDB:
        case DatabaseType.SQL_SERVER:
            return { sql: isSimpleExpression(inner) ? sql : `(${sql})` };
        default:
            return { sql: translated.sql };
    }
};

export const renderDefault = (
    value: DefaultValue,
    ctx: DefaultContext,
    raw: string
): RenderedDefault =>
    (ctx.source === ctx.target && renderAsWritten(value, ctx, raw)) ||
    convertDefault(value, ctx, raw);

const convertDefault = (
    value: DefaultValue,
    ctx: DefaultContext,
    raw: string
): RenderedDefault => {
    const { target, type } = ctx;
    const label = dialectLabels[target];
    if (
        target === DatabaseType.BIGQUERY &&
        type.kind === 'string' &&
        ['now', 'currentDate', 'currentTime'].includes(value.kind)
    ) {
        // Only a literal or a bare function call is allowed, no cast
        return {
            loss: 'BigQuery cannot use the current date or time as the default of a text column',
        };
    }
    switch (value.kind) {
        case 'none':
        case 'identity':
            return {};
        case 'unsafe':
            return {
                loss: `the default ${raw.trim().slice(0, 60)} is not a single SQL expression and was left out`,
            };
        case 'null':
            return { sql: 'NULL' };
        case 'number':
            if (
                type.kind === 'boolean' &&
                (value.value === '0' || value.value === '1')
            ) {
                return { sql: booleanFor(ctx, value.value === '1') };
            }
            if (
                !isNumericKind(type) &&
                type.kind !== 'boolean' &&
                type.kind !== 'bits'
            ) {
                return stringFor(ctx, value.value);
            }
            return { sql: value.value };
        case 'boolean':
            if (type.kind === 'string' || type.kind === 'enum') {
                return stringFor(ctx, String(value.value));
            }
            return { sql: booleanFor(ctx, value.value) };
        case 'string':
            // PostgreSQL 9 lists CURRENT_DATE as ('now'::text)::date. Without
            // its casts the text is the moment the table is created
            if (
                isPostgresFamily(ctx.source) &&
                /^now$/i.test(value.value) &&
                ['date', 'time', 'timestamp'].includes(type.kind)
            ) {
                return convertDefault({ kind: 'now' }, ctx, raw);
            }
            return stringFor(ctx, value.value);
        case 'binary':
            return binaryFor(ctx, value);
        case 'now': {
            if (type.kind === 'date') return { sql: currentDateFor(target) };
            if (type.kind === 'time')
                return convertDefault({ kind: 'currentTime' }, ctx, raw);
            if (type.kind !== 'timestamp' && type.kind !== 'string') {
                return {
                    loss: 'a current timestamp default does not fit this column and was left out',
                };
            }
            if (type.kind === 'string' && target === DatabaseType.CLICKHOUSE) {
                return { sql: 'toString(now())' };
            }
            const sql = asText(ctx, nowFor(ctx, Boolean(value.utc)));
            if (
                type.kind === 'string' &&
                isMySQLFamily(target) &&
                sql &&
                !sql.startsWith('(')
            ) {
                return { sql: `(${sql})` };
            }
            return sql ? { sql } : {};
        }
        case 'currentDate':
            if (type.kind === 'string' && target === DatabaseType.CLICKHOUSE) {
                return { sql: 'toString(today())' };
            }
            return { sql: asText(ctx, currentDateFor(target)) };
        case 'currentTime': {
            const sql = asText(ctx, currentTimeFor(target));
            return sql
                ? { sql }
                : {
                      loss: `${label} has no current time default; it was left out`,
                  };
        }
        case 'uuid': {
            const sql = uuidFor(ctx);
            return sql
                ? { sql }
                : {
                      loss: `${label} has no UUID generator; the default was left out`,
                  };
        }
        case 'user': {
            const sql = userFor(target);
            return sql
                ? { sql }
                : {
                      loss: `${label} has no current user default; it was left out`,
                  };
        }
        case 'emptyArray':
            return emptyArrayFor(ctx);
        case 'sequence':
            // Sequences are resolved by the schema model before rendering
            return { loss: `the sequence default ${value.name} was left out` };
        case 'expression': {
            const translated = translateExpression(value.text, ctx);
            if ('error' in translated) {
                return {
                    loss: `the default ${value.text.slice(0, 80)} was left out because ${translated.error}`,
                };
            }
            const isLiteral = /^[-+\d.]+$|^'(?:[^']|'')*'$/s.test(
                translated.sql
            );
            const wrap =
                !isLiteral &&
                (isMySQLFamily(target) || target === DatabaseType.SQLITE);
            return { sql: wrap ? `(${translated.sql})` : translated.sql };
        }
    }
    return {};
};
