import { DatabaseType } from '@/lib/domain/database-type';
import { dialectRules } from './dialects';

const byteLength = (value: string): number =>
    new TextEncoder().encode(value).length;

/** Short, stable suffix that keeps shortened names distinct. */
const hashSuffix = (value: string): string => {
    let hash = 5381;
    for (let i = 0; i < value.length; i++) {
        hash = ((hash * 33) ^ value.charCodeAt(i)) >>> 0;
    }
    return hash.toString(36).padStart(6, '0').slice(-6);
};

const unwrapQuotes = (name: string): string => {
    // Some importers leave the source quoting on the name
    const match = name.match(/^"([^"]+)"$|^`([^`]+)`$|^\[([^\]]+)\]$/);
    return match ? (match[1] ?? match[2] ?? match[3]) : name;
};

/** Makes a name storable in the target dialect. Quoting is separate. */
export const sanitizeIdentifier = (
    target: DatabaseType,
    rawName: string,
    fallback = 'unnamed'
): string => {
    // eslint-disable-next-line no-control-regex
    let name = unwrapQuotes(rawName.trim()).replace(/[\u0000-\u001f]/g, '');

    if (target === DatabaseType.ORACLE) {
        name = name.replace(/"/g, '_');
    } else if (target === DatabaseType.BIGQUERY) {
        name = name.replace(/[^\p{L}\p{N}\p{M}\p{Pc}\p{Pd} &%=+:'<>#|]/gu, '_');
    }

    if (!name.trim()) {
        name = fallback;
    }

    const { length, bytes } = dialectRules[target].maxIdentifier;
    const size = (value: string) => (bytes ? byteLength(value) : value.length);
    if (size(name) > length) {
        const suffix = `_${hashSuffix(name)}`;
        const chars = Array.from(name);
        while (size(chars.join('')) > length - suffix.length) {
            chars.pop();
        }
        name = `${chars.join('')}${suffix}`;
    }
    return name;
};

export const quoteIdentifier = (target: DatabaseType, name: string): string => {
    const [open, close] = dialectRules[target].quotes;
    if (
        target === DatabaseType.CLICKHOUSE ||
        target === DatabaseType.BIGQUERY
    ) {
        return `${open}${name.replace(/\\/g, '\\\\').replace(/`/g, '\\`')}${close}`;
    }
    return `${open}${name.split(close).join(close + close)}${close}`;
};

/** String literal of the target dialect. */
export const quoteLiteral = (target: DatabaseType, value: string): string => {
    // eslint-disable-next-line no-control-regex
    let escaped = value.replace(/\u0000/g, '');
    if (dialectRules[target].backslashEscapes) {
        escaped = escaped.replace(/\\/g, '\\\\');
    }
    if (target === DatabaseType.BIGQUERY) {
        // BigQuery has no '' escape and no raw line breaks in quoted strings
        return `'${escaped
            .replace(/'/g, "\\'")
            .replace(/\r/g, '\\r')
            .replace(/\n/g, '\\n')}'`;
    }
    escaped = escaped.replace(/'/g, "''");
    const prefix = target === DatabaseType.SQL_SERVER ? 'N' : '';
    return `${prefix}'${escaped}'`;
};

/** Turns arbitrary text into `--` comment lines that cannot be escaped from. */
export const lineComment = (text: string, indent = ''): string =>
    text
        .split(/\r\n|[\r\n\u0085\u2028\u2029\f\v]/)
        .map((line) => `${indent}-- ${line}`.trimEnd())
        .join('\n');

/** Single-line variant used after a column definition. */
export const inlineCommentText = (text: string): string =>
    text.replace(/[\r\n\u0085\u2028\u2029\f\v]+/g, ' ');

/** Hands out names that are unique inside a scope. */
export class NameRegistry {
    private readonly used = new Map<string, Set<string>>();

    constructor(private readonly target: DatabaseType) {}

    private fold(name: string): string {
        // Constraint and index names are compared case-insensitively on every
        // engine here: it costs nothing and is always safe.
        return name.toLowerCase();
    }

    reserve(scope: string, name: string, caseSensitive = false): boolean {
        const names = this.used.get(scope) ?? new Set<string>();
        this.used.set(scope, names);
        const key = caseSensitive ? name : this.fold(name);
        if (names.has(key)) {
            return false;
        }
        names.add(key);
        return true;
    }

    /** First free candidate, then numbered variants of the last one. */
    claim(
        scope: string,
        candidates: string[],
        options: { caseSensitive?: boolean } = {}
    ): string {
        const names = candidates.map((candidate) =>
            sanitizeIdentifier(this.target, candidate)
        );
        for (const name of names) {
            if (this.reserve(scope, name, options.caseSensitive)) {
                return name;
            }
        }
        const base = names[names.length - 1];
        for (let i = 2; ; i++) {
            const name = sanitizeIdentifier(this.target, `${base}_${i}`);
            if (this.reserve(scope, name, options.caseSensitive)) {
                return name;
            }
        }
    }
}

/** Collects notes and merges the ones that only differ by table/column. */
export class WarningCollector {
    private readonly groups = new Map<string, Set<string>>();

    add(message: string, subject?: string): void {
        const oneLine = (text: string) =>
            text.replace(/\r\n|[\r\n\u0085\u2028\u2029\f\v]/g, '\\n');
        const key = oneLine(message);
        const subjects = this.groups.get(key) ?? new Set<string>();
        this.groups.set(key, subjects);
        if (subject) {
            subjects.add(oneLine(subject));
        }
    }

    list(): string[] {
        return Array.from(this.groups, ([message, subjects]) =>
            subjects.size > 0
                ? `${message}: ${Array.from(subjects).join(', ')}.`
                : `${message}.`
        );
    }
}
