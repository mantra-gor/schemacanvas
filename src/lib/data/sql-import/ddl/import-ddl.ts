import type { DatabaseType } from '@/lib/domain/database-type';
import type { SQLParserResult } from '../common';
import { applyDDL } from './apply-ddl';
import { parseDDL } from './ddl-parser';
import type { DDLParseResult } from './ddl-types';

/** Error whose message starts with the 1-based line it refers to */
export class SQLImportError extends Error {
    constructor(
        message: string,
        readonly line?: number
    ) {
        super(line ? `Line ${line}: ${message}` : message);
        this.name = 'SQLImportError';
    }
}

export const problemWarnings = (ddl: DDLParseResult): string[] =>
    ddl.problems.map(({ line, message }) => `Line ${line}: ${message}`);

/** Throws when the script holds nothing a diagram can show */
export const assertHasTables = (
    result: SQLParserResult,
    ddl: DDLParseResult
) => {
    if (result.tables.length > 0) return;
    const [problem] = ddl.problems;
    if (problem) throw new SQLImportError(problem.message, problem.line);
    throw new SQLImportError(
        ddl.tableStatements > 0
            ? `none of the ${ddl.tableStatements} CREATE TABLE statements could be read${ddl.warnings[0] ? ` (${ddl.warnings[0]})` : ''}`
            : 'no CREATE TABLE or CREATE VIEW statement was found'
    );
};

export const assertNoFatalProblem = (ddl: DDLParseResult) => {
    const fatal = ddl.problems.find((problem) => problem.fatal);
    if (fatal) throw new SQLImportError(fatal.message, fatal.line);
};

/** Importer for dialects read only by the DDL parser */
export const importDDL = async (
    sql: string,
    databaseType: DatabaseType
): Promise<SQLParserResult> => {
    const ddl = parseDDL(sql, databaseType);
    assertNoFatalProblem(ddl);
    const result = applyDDL(ddl, databaseType);
    assertHasTables(result, ddl);
    return {
        ...result,
        warnings: [...problemWarnings(ddl), ...(result.warnings ?? [])],
    };
};
