import { DatabaseType } from '@/lib/domain/database-type';
import { dialectRules, isMySQLFamily } from './dialects';

export type Token =
    | { kind: 'string'; raw: string; value: string }
    | { kind: 'identifier'; raw: string; value: string }
    | { kind: 'word'; raw: string }
    | { kind: 'number'; raw: string }
    /** b'101', x'0F' or 0x0F */
    | { kind: 'binary'; raw: string; digits: string; base: 2 | 16 }
    | { kind: 'space'; raw: string }
    | { kind: 'operator'; raw: string };

/**
 * Splits a SQL expression written in `source` syntax. Returns null when the
 * text is not a single self-contained expression: unbalanced parentheses or
 * quotes, statement separators and comments could otherwise break out of the
 * clause they are placed in.
 */
export const tokenizeExpression = (
    text: string,
    source: DatabaseType,
    options: { isColumn?: (name: string) => boolean } = {}
): Token[] | null => {
    const tokens: Token[] = [];
    const backslash = dialectRules[source].backslashEscapes;
    const bracketIdentifiers =
        source === DatabaseType.SQL_SERVER || source === DatabaseType.SQLITE;
    const doubleQuotedStrings =
        isMySQLFamily(source) || source === DatabaseType.BIGQUERY;
    const closers: string[] = [];
    let i = 0;

    const readQuoted = (
        quote: string,
        escapes: boolean
    ): { raw: string; value: string } | null => {
        let value = '';
        let j = i + 1;
        while (j < text.length) {
            const char = text[j];
            if (escapes && char === '\\' && j + 1 < text.length) {
                const next = text[j + 1];
                value += { n: '\n', r: '\r', t: '\t', '0': '' }[next] ?? next;
                j += 2;
            } else if (char === quote && text[j + 1] === quote) {
                value += quote;
                j += 2;
            } else if (char === quote) {
                return { raw: text.slice(i, j + 1), value };
            } else {
                value += char;
                j++;
            }
        }
        return null;
    };

    while (i < text.length) {
        const char = text[i];
        const rest = text.slice(i);

        if (/\s/.test(char)) {
            const raw = rest.match(/^\s+/)![0];
            // Line breaks are harmless but make the output hard to read
            tokens.push({ kind: 'space', raw: ' ' });
            i += raw.length;
            continue;
        }

        const binary = rest.match(
            /^(?:b'([01]*)'|x'([0-9a-f]*)'|0x([0-9a-f]+)\b)/i
        );
        if (binary) {
            const [raw, bits, quotedHex, hex] = binary;
            tokens.push({
                kind: 'binary',
                raw,
                digits: bits ?? quotedHex ?? hex,
                base: bits === undefined ? 16 : 2,
            });
            i += raw.length;
            continue;
        }

        const prefix = rest.match(/^(?:[NEne])(?=')/);
        if (char === "'" || prefix) {
            const escapes =
                backslash || (prefix?.[0].toUpperCase() === 'E' && true);
            if (prefix) {
                i++;
            }
            const quoted = readQuoted("'", Boolean(escapes));
            if (!quoted) return null;
            i += quoted.raw.length;
            tokens.push({
                kind: 'string',
                raw: `${prefix?.[0] ?? ''}${quoted.raw}`,
                value: quoted.value,
            });
            continue;
        }

        if (char === '"' || char === '`') {
            const quoted = readQuoted(char, backslash);
            if (!quoted) return null;
            i += quoted.raw.length;
            const isString =
                char === '"' &&
                (doubleQuotedStrings ||
                    (source === DatabaseType.GENERIC &&
                        !options.isColumn?.(quoted.value)));
            tokens.push({
                kind: isString ? 'string' : 'identifier',
                ...quoted,
            });
            continue;
        }

        if (char === '[' && bracketIdentifiers) {
            const quoted = readQuoted(']', false);
            if (!quoted) return null;
            i += quoted.raw.length;
            tokens.push({ kind: 'identifier', ...quoted });
            continue;
        }

        const number = rest.match(/^(?:\d+(?:\.\d*)?(?:e[+-]?\d+)?|\.\d+)/i);
        if (number) {
            tokens.push({ kind: 'number', raw: number[0] });
            i += number[0].length;
            continue;
        }

        const word = rest.match(/^[\p{L}_@][\p{L}\p{N}_@]*/u);
        if (word) {
            tokens.push({ kind: 'word', raw: word[0] });
            i += word[0].length;
            continue;
        }

        if (
            char === ';' ||
            char === '$' ||
            char === '\\' ||
            rest.startsWith('--') ||
            rest.startsWith('/*') ||
            rest.startsWith('*/') ||
            (char === '#' && isMySQLFamily(source)) ||
            (rest.startsWith('//') && source === DatabaseType.SNOWFLAKE) ||
            char.charCodeAt(0) < 32
        ) {
            return null;
        }

        if ('([{'.includes(char)) {
            closers.push({ '(': ')', '[': ']', '{': '}' }[char]!);
        } else if (')]}'.includes(char) && closers.pop() !== char) {
            return null;
        }

        const operator = rest.match(
            /^(?::::?|<=>|->>|#>>|<>|!=|<=|>=|\|\||&&|->|#>|@>|<@|!~\*|!~|~\*|.)/u
        )!;
        tokens.push({
            kind: 'operator',
            // CockroachDB's type annotation 0:::DECIMAL means the same cast
            raw: operator[0] === ':::' ? '::' : operator[0],
        });
        i += operator[0].length;
    }

    return closers.length === 0 ? tokens : null;
};

export const joinTokens = (tokens: Token[]): string =>
    tokens
        .map((token) => token.raw)
        .join('')
        .trim();

export const withoutSpaces = (tokens: Token[]): Token[] =>
    tokens.filter((token) => token.kind !== 'space');
