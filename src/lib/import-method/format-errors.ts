import type { ZodError, ZodIssue } from 'zod';

const formatPath = (path: (string | number)[]): string =>
    path
        .reduce<string>(
            (text, part) =>
                typeof part === 'number'
                    ? `${text}[${part}]`
                    : `${text}.${part}`,
            ''
        )
        .replace(/^\./, '') || '(root)';

const describeValue = (root: unknown, path: (string | number)[]) => {
    let value: unknown = root;
    for (const part of path) {
        if (typeof value !== 'object' || value === null) return undefined;
        value = (value as Record<string | number, unknown>)[part];
    }
    if (value === undefined) return 'nothing';
    const text = JSON.stringify(value);
    return text && text.length > 40 ? `${text.slice(0, 40)}…` : text;
};

const describeIssue = (issue: ZodIssue, root: unknown): string => {
    const where = formatPath(issue.path);
    switch (issue.code) {
        case 'invalid_type':
            return issue.received === 'undefined'
                ? `${where}: required ${issue.expected} is missing`
                : `${where}: expected ${issue.expected}, found ${describeValue(root, issue.path)}`;
        case 'invalid_enum_value':
            return `${where}: "${String(issue.received)}" is not one of ${issue.options.map((option) => `"${String(option)}"`).join(', ')}`;
        default:
            return `${where}: ${issue.message}`;
    }
};

/** Names the first few bad paths, e.g. `tables[2].fields[0].name: ...` */
export const formatZodError = (
    error: ZodError,
    root: unknown,
    limit = 3
): string => {
    const issues = error.issues.slice(0, limit).map((issue) => {
        // A union lists one issue per branch; the first is the useful one
        if (issue.code === 'invalid_union' && issue.unionErrors[0]) {
            return describeIssue(issue.unionErrors[0].issues[0], root);
        }
        return describeIssue(issue, root);
    });
    const more = error.issues.length - limit;
    return `${issues.join('; ')}${more > 0 ? ` (and ${more} more)` : ''}`;
};

/** JSON.parse with the line and column of a syntax error */
export const parseJSONWithPosition = (text: string): unknown => {
    try {
        return JSON.parse(text);
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const position = Number(message.match(/position (\d+)/)?.[1]);
        const lineColumn = message.match(/line (\d+) column (\d+)/);
        let where = '';
        if (lineColumn) {
            where = `line ${lineColumn[1]}, column ${lineColumn[2]}`;
        } else if (Number.isFinite(position)) {
            const before = text.slice(0, position).split('\n');
            where = `line ${before.length}, column ${before[before.length - 1].length + 1}`;
        }
        const reason = message
            .replace(/^JSON\.parse: /, '')
            .replace(/ in JSON at position \d+.*$/, '')
            .replace(/ at line \d+ column \d+ of the JSON data$/, '');
        throw new Error(
            `Invalid JSON${where ? ` at ${where}` : ''}: ${reason}`
        );
    }
};
