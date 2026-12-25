import type { ImportMethod } from './import-method';

/**
 * True for the result of a metadata query, however a client prints it: as it
 * is, as a cell of a CSV file, below the name of its column or in a frame.
 */
const isQueryResult = (content: string): boolean =>
    // Starts with JSON, and not with a comment
    /^(?!\s*(--|\/|#))\W*(metadata_json_to_import\W*)?[{[]\W*"/i.test(
        content
    ) &&
    // It ends there too, unless the client added a line or cut it off
    (/[}\]]\W*$/.test(content) || /"tables\W*"\W*:/.test(content));

// Table "public"."users" as u [note: 'all of them'] {   or   Ref: a.b > c.d
const DBML_BLOCK =
    /^[^\S\n]*((Table|TablePartial|TableGroup|Enum|Project|Note|Ref)\b[^\n;(]*\s*\{|Ref\b[^\n;(]*:)/im;

/** The settings of a column. In SQL Server scripts [pk] can be a name. */
const DBML_SETTINGS = /\[(pk\b|primary key\b|ref:\s*[<>-])/i;

const DDL =
    /\b(CREATE|ALTER|DROP)\s+TABLE\b|\bCREATE\s+(\w+\s+){0,5}(TABLE|VIEW|INDEX|PROCEDURE|FUNCTION|SCHEMA|DATABASE)\b/i;

/** What a text is, or null when it could be anything */
export const detectImportMethod = (content: string): ImportMethod | null => {
    // First, because the texts of a result can contain SQL and DBML
    if (isQueryResult(content)) return 'query';
    if (DBML_BLOCK.test(content)) return 'dbml';
    if (DDL.test(content)) return 'ddl';
    if (DBML_SETTINGS.test(content)) return 'dbml';
    return /^\s*(\{[^]*\}|\[[^]*\])\s*$/.test(content) ? 'query' : null;
};
