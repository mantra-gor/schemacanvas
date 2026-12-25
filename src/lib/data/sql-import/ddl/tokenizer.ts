import { DatabaseType } from '@/lib/domain/database-type';

export type TokenType = 'word' | 'quoted' | 'string' | 'number' | 'punct';

export interface Token {
    type: TokenType;
    /** Unquoted, unescaped text for identifiers and strings */
    value: string;
    /** Upper-cased text of unquoted words and punctuation, otherwise '' */
    upper: string;
    start: number;
    end: number;
    line: number;
}

export interface LexicalProblem {
    message: string;
    line: number;
}

export interface SQLStatement {
    tokens: Token[];
    line: number;
}

const DOUBLE_QUOTED_STRINGS = new Set([
    DatabaseType.MYSQL,
    DatabaseType.MARIADB,
    DatabaseType.BIGQUERY,
]);
const BACKSLASH_ESCAPES = new Set([
    DatabaseType.MYSQL,
    DatabaseType.MARIADB,
    DatabaseType.BIGQUERY,
    DatabaseType.CLICKHOUSE,
    DatabaseType.SNOWFLAKE,
]);
/** These print a quoted name like a string: `a \`b\`` */
const BACKSLASH_IN_NAMES = new Set([
    DatabaseType.CLICKHOUSE,
    DatabaseType.BIGQUERY,
]);
const HASH_COMMENTS = new Set([
    DatabaseType.MYSQL,
    DatabaseType.MARIADB,
    DatabaseType.BIGQUERY,
]);
const BRACKET_IDENTIFIERS = new Set([
    DatabaseType.SQL_SERVER,
    DatabaseType.SQLITE,
]);
/** The text of these comments is part of the script: /*!50001 VIEW ... *\/ */
const EXECUTABLE_COMMENTS = new Set([DatabaseType.MYSQL, DatabaseType.MARIADB]);
/** Statements of the client program, up to the end of the line */
const CLIENT_COMMANDS: Partial<Record<DatabaseType, RegExp>> = {
    [DatabaseType.ORACLE]: /^(REM|REMARK|PROMPT)$/,
};
const DOLLAR_QUOTING = new Set([
    DatabaseType.POSTGRESQL,
    DatabaseType.COCKROACHDB,
    DatabaseType.SNOWFLAKE,
]);

/** Oracle: q'[it's]' ends with the bracket that closes the first one */
const CLOSING: Record<string, string> = {
    '[': ']',
    '(': ')',
    '{': '}',
    '<': '>',
};
const WORD_START = /[\p{L}_@#]/u;
const WORD_PART = /[\p{L}\p{N}_$#@]/u;
const ESCAPES: Record<string, string> = {
    n: '\n',
    r: '\r',
    t: '\t',
    '0': '\0',
};

/** `COPY table (columns) FROM stdin [options];` was just read */
const isCopyFromStdin = (tokens: Token[]): boolean => {
    for (let i = tokens.length - 2; i > 0; i--) {
        const { upper } = tokens[i];
        if (upper === ';') return false;
        if (upper === 'STDIN' && tokens[i - 1].upper === 'FROM') return true;
    }
    return false;
};

export const tokenizeSQL = (
    sql: string,
    databaseType: DatabaseType
): { tokens: Token[]; problems: LexicalProblem[] } => {
    const tokens: Token[] = [];
    const problems: LexicalProblem[] = [];
    let pos = 0;
    let line = 1;
    let openExecutable = 0;
    /** MySQL: set by DELIMITER around stored programs */
    let delimiter = ';';

    const endOfLine = () => {
        const end = sql.indexOf('\n', pos);
        return end === -1 ? sql.length : end;
    };
    const advanceTo = (end: number) => {
        for (; pos < end; pos++) {
            if (sql[pos] === '\n') line++;
        }
    };
    const push = (
        type: TokenType,
        start: number,
        end: number,
        value = sql.slice(start, end)
    ) => {
        tokens.push({
            type,
            value,
            upper:
                type === 'word' || type === 'punct' ? value.toUpperCase() : '',
            start,
            end,
            line,
        });
        advanceTo(end);
    };
    const skipTo = (terminator: string, from: number, what: string) => {
        const end = sql.indexOf(terminator, from);
        if (end === -1) {
            problems.push({
                message: `Unterminated ${what} starting on line ${line}`,
                line,
            });
        }
        return end === -1 ? sql.length : end + terminator.length;
    };

    /** Reads a quoted region; a doubled closing quote is an escaped one. */
    const readQuoted = (
        type: 'quoted' | 'string',
        start: number,
        open: string,
        close: string,
        backslash: boolean
    ) => {
        let value = '';
        let i = start + open.length;
        while (i < sql.length) {
            if (backslash && sql[i] === '\\' && i + 1 < sql.length) {
                value += ESCAPES[sql[i + 1]] ?? sql[i + 1];
                i += 2;
            } else if (sql.startsWith(close, i)) {
                if (close.length === 1 && sql[i + 1] === close) {
                    value += close;
                    i += 2;
                    continue;
                }
                push(type, pos, i + close.length, value);
                return;
            } else {
                value += sql[i++];
            }
        }
        problems.push({
            message: `Unterminated ${type === 'string' ? 'string' : 'quoted name'} starting on line ${line}`,
            line,
        });
        push(type, pos, sql.length, value);
    };

    while (pos < sql.length) {
        const ch = sql[pos];
        const next = sql[pos + 1];

        if (/\s/.test(ch) || ch === '\uFEFF') {
            advanceTo(pos + 1);
        } else if (
            (ch === '-' && next === '-') ||
            (ch === '#' && HASH_COMMENTS.has(databaseType)) ||
            (ch === '/' &&
                next === '/' &&
                databaseType === DatabaseType.SNOWFLAKE)
        ) {
            advanceTo(endOfLine());
        } else if (delimiter !== ';' && sql.startsWith(delimiter, pos)) {
            push('punct', pos, pos + delimiter.length);
            tokens[tokens.length - 1].upper = ';';
        } else if (
            EXECUTABLE_COMMENTS.has(databaseType) &&
            /^\/\*M?!/.test(sql.slice(pos, pos + 4))
        ) {
            // Only the marker and the version are skipped
            advanceTo(
                pos + sql.slice(pos, pos + 12).match(/^\/\*M?!\d*/)![0].length
            );
            openExecutable++;
        } else if (openExecutable > 0 && ch === '*' && next === '/') {
            advanceTo(pos + 2);
            openExecutable--;
        } else if (ch === '/' && next === '*') {
            advanceTo(skipTo('*/', pos + 2, 'comment'));
        } else if (
            databaseType === DatabaseType.BIGQUERY &&
            (sql.startsWith('"""', pos) || sql.startsWith("'''", pos))
        ) {
            const quote = sql.slice(pos, pos + 3);
            readQuoted('string', pos, quote, quote, true);
        } else if (ch === "'") {
            readQuoted(
                'string',
                pos,
                ch,
                ch,
                BACKSLASH_ESCAPES.has(databaseType)
            );
        } else if (ch === '"') {
            const isString = DOUBLE_QUOTED_STRINGS.has(databaseType);
            readQuoted(
                isString ? 'string' : 'quoted',
                pos,
                ch,
                ch,
                isString || BACKSLASH_IN_NAMES.has(databaseType)
            );
        } else if (ch === '`') {
            readQuoted(
                'quoted',
                pos,
                ch,
                ch,
                BACKSLASH_IN_NAMES.has(databaseType)
            );
        } else if (ch === '[' && BRACKET_IDENTIFIERS.has(databaseType)) {
            readQuoted('quoted', pos, '[', ']', false);
        } else if (
            ch === '$' &&
            DOLLAR_QUOTING.has(databaseType) &&
            /^\$[\p{L}\p{N}_]*\$/u.test(sql.slice(pos, pos + 64))
        ) {
            const tag = sql.slice(pos, sql.indexOf('$', pos + 1) + 1);
            const end = skipTo(tag, pos + tag.length, 'dollar-quoted string');
            push(
                'string',
                pos,
                end,
                sql.slice(pos + tag.length, end - tag.length)
            );
        } else if (
            databaseType === DatabaseType.ORACLE &&
            /^n?q'\S/i.test(sql.slice(pos, pos + 4))
        ) {
            const start = sql.indexOf("'", pos) + 2;
            const open = sql[start - 1];
            const end = skipTo(`${CLOSING[open] ?? open}'`, start, 'string');
            push('string', pos, end, sql.slice(start, end - 2));
        } else if (
            /[nNeErRbB]/.test(ch) &&
            next === "'" &&
            !(ch.toLowerCase() === 'b' && BRACKET_IDENTIFIERS.has(databaseType))
        ) {
            // N'..' / E'..' / R'..' / B'..' literals
            const lower = ch.toLowerCase();
            readQuoted(
                'string',
                pos + 1,
                "'",
                "'",
                lower === 'e' ||
                    (lower !== 'r' && BACKSLASH_ESCAPES.has(databaseType))
            );
        } else if (/[0-9]/.test(ch)) {
            let end = pos + 1;
            while (end < sql.length && /[\p{L}\p{N}_.]/u.test(sql[end])) end++;
            push('number', pos, end);
        } else if (WORD_START.test(ch)) {
            let end = pos + 1;
            while (end < sql.length && WORD_PART.test(sql[end])) end++;
            const word = sql.slice(pos, end).toUpperCase();
            const previous = tokens[tokens.length - 1]?.upper ?? ';';
            const startsStatement = previous === ';' || previous === '/';
            if (
                word === 'DELIMITER' &&
                startsStatement &&
                EXECUTABLE_COMMENTS.has(databaseType)
            ) {
                delimiter = sql.slice(end, endOfLine()).trim() || ';';
                advanceTo(endOfLine());
            } else if (
                startsStatement &&
                CLIENT_COMMANDS[databaseType]?.test(word)
            ) {
                advanceTo(endOfLine());
            } else {
                push('word', pos, end);
            }
        } else if (ch === ';' && delimiter !== ';') {
            // Inside a stored program
            advanceTo(pos + 1);
        } else {
            push('punct', pos, pos + 1);
            if (ch === ';' && isCopyFromStdin(tokens)) {
                // The rows of a dump follow, up to a line with only \.
                const end = sql.slice(pos).search(/^\\\.[^\S\n]*$/m);
                advanceTo(end === -1 ? sql.length : pos + end + 2);
            }
        }
    }

    return { tokens, problems };
};

const STORED_PROGRAMS = new Set([
    'PROCEDURE',
    'PROC',
    'FUNCTION',
    'TRIGGER',
    'PACKAGE',
    'EVENT',
]);

/**
 * Splits tokens on `;`, on batch separators (GO, a lone `/`) and before a
 * top-level CREATE/ALTER that starts a line, because T-SQL scripts often omit
 * the semicolon.
 */
export const splitStatements = (
    sql: string,
    tokens: Token[]
): { statements: SQLStatement[]; problems: LexicalProblem[] } => {
    const statements: SQLStatement[] = [];
    const problems: LexicalProblem[] = [];
    let current: Token[] = [];
    let openParens: Token[] = [];

    const startsLine = (token: Token) =>
        /(^|\n)[^\S\n]*$/.test(
            sql.slice(Math.max(0, token.start - 200), token.start)
        );
    const isAloneOnLine = (token: Token) =>
        startsLine(token) && /^[^\S\n]*(\n|$)/.test(sql.slice(token.end));

    /**
     * The separator after a stored program, whose body can hold statements
     * of its own; undefined when only semicolons follow.
     */
    let hasSeparators = true;
    const endOfProgram = (start: number): number | undefined => {
        if (!hasSeparators) return undefined;
        for (let i = start; i < tokens.length; i++) {
            const token = tokens[i];
            const isSeparator =
                token.upper === ';'
                    ? token.value !== ';'
                    : (token.upper === 'GO' || token.upper === '/') &&
                      isAloneOnLine(token);
            if (isSeparator) return i;
        }
        hasSeparators = false;
        return undefined;
    };
    const isProgram = (start: number): boolean => {
        for (let i = start + 1; i < Math.min(start + 14, tokens.length); i++) {
            const { upper } = tokens[i];
            if (STORED_PROGRAMS.has(upper)) return true;
            if (upper === '(' || upper === ';' || upper === 'TABLE') break;
        }
        return false;
    };

    const finish = () => {
        if (current.length > 0) {
            statements.push({ tokens: current, line: current[0].line });
            if (openParens.length > 0) {
                const open = openParens[openParens.length - 1];
                problems.push({
                    message: `Missing closing parenthesis for the one opened on line ${open.line}`,
                    line: open.line,
                });
            }
        }
        current = [];
        openParens = [];
    };

    for (let index = 0; index < tokens.length; index++) {
        const token = tokens[index];
        if (token.upper === ';') {
            finish();
            continue;
        }
        if (
            (token.upper === 'GO' || token.upper === '/') &&
            isAloneOnLine(token)
        ) {
            finish();
            continue;
        }
        if (
            openParens.length === 0 &&
            current.length > 0 &&
            (token.upper === 'CREATE' ||
                (token.upper === 'ALTER' &&
                    tokens[index + 1]?.upper === 'TABLE')) &&
            startsLine(token)
        ) {
            finish();
        }
        if (
            current.length === 0 &&
            (token.upper === 'CREATE' || token.upper === 'ALTER') &&
            isProgram(index)
        ) {
            const end = endOfProgram(index);
            if (end !== undefined) {
                index = end;
                continue;
            }
        }
        if (token.upper === '(') {
            openParens.push(token);
        } else if (token.upper === ')') {
            if (openParens.length === 0) {
                problems.push({
                    message: `Unexpected closing parenthesis on line ${token.line}`,
                    line: token.line,
                });
            }
            openParens.pop();
        }
        current.push(token);
    }
    finish();

    return { statements, problems };
};
