/** Prints the result of a metadata query as the usual clients print it */
type Print = (json: string) => string;

const COLUMN = 'metadata_json_to_import';

const widthOf = (text: string) => [...text].length;

const line = (char: string, width: number) => char.repeat(width + 2);

const centred = (text: string, width: number) => {
    const spare = width - widthOf(text);
    const left = Math.floor(spare / 2);
    return ' '.repeat(left) + text + ' '.repeat(spare - left);
};

const startOfLine = (text: string, width: number) =>
    text + ' '.repeat(width - widthOf(text));

/** A table with a border, of which the corners and lines are given */
const boxed =
    (
        [top, middle, bottom]: [string, string, string],
        side: string,
        align = startOfLine,
        width = widthOf
    ): Print =>
    (json) => {
        const border = ([left, dash, right]: string) =>
            `${left}${line(dash, width(json))}${right}`;
        return [
            border(top),
            `${side} ${align(COLUMN, width(json))} ${side}`,
            border(middle),
            `${side} ${startOfLine(json, width(json))} ${side}`,
            border(bottom),
            '',
        ].join('\n');
    };

const LINES: [string, string, string] = ['+-+', '+-+', '+-+'];

const asCsvCell: Print = (json) => `"${json.replace(/"/g, '""')}"`;

export const CLIENT_OUTPUT: Record<string, Print> = {
    'a copied cell': (json) => json,
    'a copied cell with quotes (pgAdmin)': asCsvCell,
    'a CSV file': (json) => `${COLUMN}\n${asCsvCell(json)}\n`,
    'a CSV file from Windows': (json) =>
        `\uFEFF"${COLUMN}"\r\n${asCsvCell(json)}\r\n`,

    psql: (json) =>
        ` ${centred(COLUMN, widthOf(json))} \n${line('-', widthOf(json))}\n ${json}\n(1 row)\n\n`,
    'psql -tA': (json) => `${json}\n`,
    'psql with a border': (json) =>
        `${boxed(LINES, '|', centred)(json)}(1 row)\n\n`,
    'psql with \\x': (json) =>
        `-[ RECORD 1 ]-----------+${line('-', widthOf(json) - 1)}\n${COLUMN} | ${json}\n\n`,

    // It counts bytes, not characters
    'mysql --table': boxed(
        LINES,
        '|',
        startOfLine,
        (text) => new TextEncoder().encode(text).length
    ),
    'mysql --batch': (json) => `${COLUMN}\n${json.replace(/\\/g, '\\\\')}\n`,
    'mysql \\G': (json) =>
        `${'*'.repeat(27)} 1. row ${'*'.repeat(27)}\n${COLUMN}: ${json}\n`,

    'sqlite3 -box': boxed(['┌─┐', '├─┤', '└─┘'], '│', centred),
    'sqlite3 -json': (json) => `[{"${COLUMN}":${JSON.stringify(json)}}]\n`,
    // One line per element, and a list around the results
    'wrangler --json': (json) =>
        `${JSON.stringify([{ results: [{ [COLUMN]: json }], success: true, meta: { duration: 0.2 } }], null, 2)}\n`,

    'BigQuery, results as JSON': (json) =>
        `${JSON.stringify([{ [COLUMN]: json }], null, 2)}\n`,
    'bq --format=json': (json) => `[{"${COLUMN}":${JSON.stringify(json)}}]\n`,
    'bq --format=pretty': boxed(LINES, '|'),

    'ClickHouse TSV': (json) =>
        `${json.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}\n`,
    'ClickHouse Vertical': (json) => `Row 1:\n──────\n${COLUMN}: ${json}\n`,
    'ClickHouse JSON': (json) =>
        [
            '{',
            '\t"meta":',
            '\t[',
            '\t\t{',
            `\t\t\t"name": "${COLUMN}",`,
            '\t\t\t"type": "String"',
            '\t\t}',
            '\t],',
            '',
            '\t"data":',
            '\t[',
            '\t\t{',
            `\t\t\t"${COLUMN}": ${JSON.stringify(json).replace(/\//g, '\\/')}`,
            '\t\t}',
            '\t],',
            '',
            '\t"rows": 1,',
            '',
            '\t"statistics":',
            '\t{',
            '\t\t"elapsed": 0.001,',
            '\t\t"rows_read": 1,',
            '\t\t"bytes_read": 1',
            '\t}',
            '}',
            '',
        ].join('\n'),
    'ClickHouse JSONEachRow': (json) =>
        `{"${COLUMN}":${JSON.stringify(json).replace(/\//g, '\\/')}}\n`,

    // It breaks long lines wherever they reach the end, also inside a value
    'SQL*Plus': (json) =>
        [
            '',
            COLUMN.toUpperCase(),
            '-'.repeat(80),
            ...(json.match(/[^]{1,80}/g) ?? []),
            '',
            'SQL> ',
        ].join('\n'),
    'SQL*Plus on Windows': (json) =>
        `${COLUMN.toUpperCase()}\r\n${(json.match(/[^]{1,37}/g) ?? []).join('\r\n')}\r\n`,

    'CockroachDB --format=records': (json) =>
        `-[ RECORD 1 ]\n${COLUMN} | ${json}\n`,
    'CockroachDB --format=tsv': (json) => `${COLUMN}\n${asCsvCell(json)}\n`,
};
