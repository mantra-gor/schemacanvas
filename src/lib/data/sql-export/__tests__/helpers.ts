import { DatabaseType } from '@/lib/domain/database-type';
import { dialectRules } from '../engine/dialects';

/** Whether a backslash escapes the next character inside each quote. */
const escapes = (target: DatabaseType | undefined, quote: string) => {
    if (!target) return quote === "'";
    if (quote === "'") return dialectRules[target].backslashEscapes;
    return (
        quote === '`' &&
        (target === DatabaseType.CLICKHOUSE || target === DatabaseType.BIGQUERY)
    );
};

/**
 * Removes string literals, quoted names and comments so tests can look for
 * keywords and type names without matching user text.
 */
export const stripLiteralsAndComments = (
    sql: string,
    target?: DatabaseType
): string => {
    let out = '';
    let i = 0;
    while (i < sql.length) {
        const ch = sql[i];
        const next = sql[i + 1];
        if (ch === '-' && next === '-') {
            while (i < sql.length && sql[i] !== '\n') i++;
            continue;
        }
        if (ch === '/' && next === '*') {
            const end = sql.indexOf('*/', i + 2);
            i = end === -1 ? sql.length : end + 2;
            out += ' ';
            continue;
        }
        if (ch === "'" || ch === '"' || ch === '`' || ch === '[') {
            const close = ch === '[' ? ']' : ch;
            i++;
            while (i < sql.length) {
                if (sql[i] === '\\' && escapes(target, ch)) {
                    i += 2;
                    continue;
                }
                if (sql[i] === close) {
                    if (sql[i + 1] === close) {
                        i += 2;
                        continue;
                    }
                    break;
                }
                i++;
            }
            i++;
            out += ch === "'" ? "''" : ' ident ';
            continue;
        }
        out += ch;
        i++;
    }
    return out;
};

/** Splits a script into statements, keeping literals intact. */
export const splitStatements = (
    sql: string,
    target?: DatabaseType
): string[] => {
    const statements: string[] = [];
    let current = '';
    let i = 0;
    let depth = 0;
    while (i < sql.length) {
        const ch = sql[i];
        if (ch === '-' && sql[i + 1] === '-') {
            while (i < sql.length && sql[i] !== '\n') i++;
            continue;
        }
        if (ch === "'" || ch === '"' || ch === '`' || ch === '[') {
            const close = ch === '[' ? ']' : ch;
            let j = i + 1;
            while (j < sql.length) {
                if (sql[j] === '\\' && escapes(target, ch)) {
                    j += 2;
                    continue;
                }
                if (sql[j] === close) {
                    if (sql[j + 1] === close) {
                        j += 2;
                        continue;
                    }
                    break;
                }
                j++;
            }
            current += sql.slice(i, j + 1);
            i = j + 1;
            continue;
        }
        if (/^BEGIN\b/i.test(sql.slice(i)) && /\n\s*$|^$/.test(current)) {
            // T-SQL IF ... BEGIN ... END blocks stay in one statement
            if (/IF NOT EXISTS/i.test(current)) depth++;
        }
        if (depth > 0 && /^END;/i.test(sql.slice(i))) {
            depth--;
            current += 'END;';
            i += 4;
            if (depth === 0) {
                statements.push(current.trim());
                current = '';
            }
            continue;
        }
        if (ch === ';' && depth === 0) {
            if (current.trim()) statements.push(current.trim());
            current = '';
            i++;
            continue;
        }
        current += ch;
        i++;
    }
    if (current.trim()) statements.push(current.trim());
    return statements;
};

/** Type names and clauses that must never appear in a target's output. */
export const FOREIGN_TO_TARGET: Record<DatabaseType, RegExp> = {
    [DatabaseType.POSTGRESQL]:
        /\b(VARCHAR2|NVARCHAR|INT64|FLOAT64|STRING|Nullable|DATETIME|TINYINT|MEDIUMINT|VARIANT|CLOB|NUMBER|UNIQUEIDENTIFIER|LONGTEXT|AUTO_INCREMENT|AUTOINCREMENT|IDENTITY\(|DATETIMEOFFSET|ENGINE|NOT ENFORCED)\b/i,
    [DatabaseType.COCKROACHDB]:
        /\b(VARCHAR2|NVARCHAR|INT64|FLOAT64|STRING|Nullable|DATETIME|TINYINT|MEDIUMINT|VARIANT|CLOB|NUMBER|UNIQUEIDENTIFIER|LONGTEXT|AUTO_INCREMENT|AUTOINCREMENT|IDENTITY\(|DATETIMEOFFSET|ENGINE|NOT ENFORCED|xml|money)\b/i,
    [DatabaseType.MYSQL]:
        /\b(VARCHAR2|NVARCHAR|INT64|FLOAT64|STRING|Nullable|jsonb|timestamptz|UUID|VARIANT|CLOB|NUMBER|UNIQUEIDENTIFIER|BYTEA|SERIAL|IDENTITY|DATETIMEOFFSET|ENGINE|NOT ENFORCED|INET)\b/i,
    [DatabaseType.MARIADB]:
        /\b(VARCHAR2|NVARCHAR|INT64|FLOAT64|STRING|Nullable|jsonb|timestamptz|VARIANT|CLOB|NUMBER|UNIQUEIDENTIFIER|BYTEA|SERIAL|IDENTITY|DATETIMEOFFSET|ENGINE|NOT ENFORCED)\b/i,
    [DatabaseType.SQL_SERVER]:
        /\b(VARCHAR2|INT64|FLOAT64|STRING|Nullable|jsonb|timestamptz|UUID|VARIANT|CLOB|NUMBER|BYTEA|SERIAL|BOOLEAN|LONGTEXT|AUTO_INCREMENT|AUTOINCREMENT|ENGINE|NOT ENFORCED|TIMESTAMP|DOUBLE|JSON\b(?!\]))\b/i,
    [DatabaseType.SQLITE]:
        /\b(VARCHAR2|NVARCHAR\(MAX\)|INT64|STRING|Nullable|jsonb|timestamptz|VARIANT|UNIQUEIDENTIFIER|BYTEA|SERIAL|AUTO_INCREMENT|IDENTITY|ENGINE|NOT ENFORCED|ENUM|ALTER TABLE)\b/i,
    [DatabaseType.CLICKHOUSE]:
        /\b(VARCHAR2|NVARCHAR|VARCHAR|INT64(?!\))|jsonb|timestamptz|VARIANT|CLOB|NUMBER|UNIQUEIDENTIFIER|BYTEA|SERIAL|AUTO_INCREMENT|AUTOINCREMENT|IDENTITY|FOREIGN KEY|REFERENCES|UNIQUE|NOT NULL|NOT ENFORCED)\b/,
    [DatabaseType.ORACLE]:
        /\b(NVARCHAR\(MAX\)|INT64|FLOAT64|STRING|Nullable|jsonb|timestamptz|VARIANT|UNIQUEIDENTIFIER|BYTEA|SERIAL|TEXT|BOOLEAN|DATETIME|TINYINT|BIGINT|AUTO_INCREMENT|AUTOINCREMENT|IDENTITY\(|ENGINE|NOT ENFORCED|ON UPDATE)\b/i,
    [DatabaseType.SNOWFLAKE]:
        /\b(VARCHAR2|NVARCHAR|INT64|FLOAT64|STRING|Nullable|jsonb|timestamptz|UUID|UNIQUEIDENTIFIER|BYTEA|SERIAL|CLOB|LONGTEXT|AUTO_INCREMENT|IDENTITY\(|ENGINE|NOT ENFORCED|CREATE INDEX)\b/i,
    [DatabaseType.BIGQUERY]:
        /\b(VARCHAR2|NVARCHAR|VARCHAR|Nullable|jsonb|timestamptz|UUID|VARIANT|CLOB|UNIQUEIDENTIFIER|BYTEA|SERIAL|INTEGER|BIGINT|TEXT|AUTO_INCREMENT|AUTOINCREMENT|ENGINE|UNIQUE|CHECK|CREATE INDEX|ON DELETE|ON UPDATE)\b/i,
    [DatabaseType.GENERIC]: /\b(Nullable|ENGINE|NOT ENFORCED|AUTO_INCREMENT)\b/,
};
