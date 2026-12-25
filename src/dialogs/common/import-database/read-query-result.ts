import { DatabaseType } from '@/lib/domain/database-type';
import {
    isMySQLFamily,
    isPostgresFamily,
} from '@/lib/data/sql-export/engine/dialects';
import {
    loadDatabaseMetadata,
    type DatabaseMetadata,
} from '@/lib/data/import-metadata/metadata-types/database-metadata';
import { fixMetadataJson } from '@/lib/data/import-metadata/utils';
import { detectImportMethod } from '@/lib/import-method/detect-import-method';
import { parseJSONWithPosition } from '@/lib/import-method/format-errors';

export type QueryResultProblem =
    /** A client shortened the text, or not all of it was copied */
    | { reason: 'cut_off' }
    | { reason: 'no_tables' }
    /** The query itself was pasted */
    | { reason: 'is_query' }
    | { reason: 'other_method'; method: 'ddl' | 'dbml' | 'json' }
    | { reason: 'other_database'; found: DatabaseType[] }
    | { reason: 'not_a_result'; detail: string };

export class QueryResultError extends Error {
    constructor(readonly problem: QueryResultProblem) {
        super(problem.reason);
        this.name = 'QueryResultError';
    }
}

/** True when the JSON is right up to its end, but the end comes too early */
const breaksOff = (json: string): boolean => {
    try {
        JSON.parse(json);
        return false;
    } catch (error) {
        const message = String(error);
        // In the words of Chrome, Firefox and Safari
        return (
            /unterminated|unexpected e(nd|of)|end of data/i.test(message) ||
            message.includes(`at position ${json.length} `)
        );
    }
};

const fromFirstBrace = (text: string): string =>
    text.slice(Math.max(text.indexOf('{'), 0));

/** The same for text that a client wrote in its own way */
const breaksOffWrapped = (text: string): boolean =>
    (/^\s*[{[]/.test(text) && !/[}\]]\s*$/.test(text)) ||
    [
        // SQL*Plus breaks lines anywhere
        text.replace(/[\r\n]/g, ''),
        // The mysql client puts a backslash before each backslash
        text.replace(/\\(.)/g, '$1'),
        // A cell of a CSV file doubles the quotes
        text.replace(/""/g, '"'),
    ].some((json) => breaksOff(fromFirstBrace(json)));

const describeError = (error: unknown): string =>
    error instanceof Error ? error.message : String(error);

/** True for a diagram that was saved as JSON */
const isDiagram = (text: string): boolean => {
    try {
        const json: unknown = JSON.parse(text);
        return (
            typeof json === 'object' &&
            json !== null &&
            'databaseType' in json &&
            'tables' in json
        );
    } catch {
        return false;
    }
};

const findProblem = (text: string, error: unknown): QueryResultProblem => {
    if (isDiagram(text)) return { reason: 'other_method', method: 'json' };
    const method = detectImportMethod(text);
    if (method === 'ddl' || method === 'dbml') {
        return { reason: 'other_method', method };
    }
    if (
        /^\s*(\/\*|--|#|(select|with|set|execute|psql|wrangler)\b)/i.test(text)
    ) {
        return { reason: 'is_query' };
    }
    // MariaDB returns NULL when no database is selected
    const rest = text.replace(/metadata_json_to_import|null|\d+ rows?/gi, '');
    if (!/\w/.test(rest)) return { reason: 'no_tables' };
    if (breaksOffWrapped(text)) return { reason: 'cut_off' };

    let detail = describeError(error);
    try {
        parseJSONWithPosition(text);
    } catch (syntaxError) {
        // The place in the text of the user, not in the repaired one
        detail = describeError(syntaxError);
    }
    return { reason: 'not_a_result', detail };
};

const SQL_SERVER_TYPE =
    /^(n(var)?char|ntext|datetime2|datetimeoffset|uniqueidentifier|smallmoney|sql_variant)\b|\(max\)/;

/**
 * Which databases have a query that returns such a result. Unknown when it
 * has none of the marks that the queries leave.
 */
const findDatabases = (
    result: object,
    { tables, views, columns }: DatabaseMetadata
): DatabaseType[] | undefined => {
    if ('custom_types' in result) {
        return [DatabaseType.POSTGRESQL, DatabaseType.COCKROACHDB];
    }
    if ([...tables, ...views].some(({ sql }) => sql)) {
        if ('quote' in result) return [DatabaseType.CLICKHOUSE];
        return 'database_name' in result
            ? [DatabaseType.BIGQUERY]
            : [DatabaseType.SQLITE];
    }
    if ('quote' in result) return [DatabaseType.MYSQL, DatabaseType.MARIADB];

    const hasType = (pattern: RegExp) =>
        columns.some(({ type }) => pattern.test(type));
    if ('check_constraints' in result) {
        if (hasType(/^(N?VARCHAR2|NUMBER|N?CLOB|RAW)\b/)) {
            return [DatabaseType.ORACLE];
        }
        return hasType(SQL_SERVER_TYPE) ? [DatabaseType.SQL_SERVER] : undefined;
    }
    return hasType(
        /^(NUMBER\(\d+,\d+\)|VARCHAR\(16777216\)|TIMESTAMP_[NL]?TZ)$/
    )
        ? [DatabaseType.SNOWFLAKE]
        : undefined;
};

/** Whether one of them understands most of what is written for the other */
export const isAlike = (a: DatabaseType, b: DatabaseType): boolean =>
    a === b ||
    (isPostgresFamily(a) && isPostgresFamily(b)) ||
    (isMySQLFamily(a) && isMySQLFamily(b));

/**
 * Reads what a query returned, as it was copied from a database client.
 * Throws a QueryResultError that says why it cannot be imported.
 */
export const readQueryResult = (
    text: string,
    databaseType: DatabaseType
): DatabaseMetadata => {
    // Nothing can repair this, and trying takes long for a big result
    if (breaksOff(fromFirstBrace(text)) && text.includes('{')) {
        throw new QueryResultError({ reason: 'cut_off' });
    }

    let json: string;
    let metadata: DatabaseMetadata;
    try {
        json = fixMetadataJson(text);
        metadata = loadDatabaseMetadata(json);
    } catch (error) {
        throw new QueryResultError(findProblem(text, error));
    }

    if (metadata.tables.length + metadata.views.length === 0) {
        throw new QueryResultError(
            isDiagram(text)
                ? { reason: 'other_method', method: 'json' }
                : { reason: 'no_tables' }
        );
    }
    const found = findDatabases(JSON.parse(json), metadata);
    if (found && !found.some((type) => isAlike(type, databaseType))) {
        throw new QueryResultError({ reason: 'other_database', found });
    }
    return metadata;
};

/** Some versions of SQLite return the lists as text */
const parseNested = (value: unknown): unknown => {
    if (typeof value !== 'string' || !/^\s*\[/.test(value)) return value;
    try {
        return JSON.parse(value);
    } catch {
        return value;
    }
};

/**
 * The result as JSON with a line for each value, which the editor handles
 * better than one endless line. Undefined when the text cannot be read.
 */
export const formatQueryResult = (text: string): string | undefined => {
    if (breaksOff(fromFirstBrace(text))) return undefined;
    try {
        const result: unknown = JSON.parse(fixMetadataJson(text));
        if (typeof result !== 'object' || result === null) return undefined;
        const lists = Object.entries(result).map(([key, value]) => [
            key,
            parseNested(value),
        ]);
        return JSON.stringify(
            Array.isArray(result) ? result : Object.fromEntries(lists),
            null,
            2
        );
    } catch {
        return undefined;
    }
};
