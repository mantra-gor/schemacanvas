import type { DatabaseType } from '@/lib/domain/database-type';
import { parseDDL } from '../ddl/ddl-parser';
import type { ValidationResult } from './postgresql-validator';

/**
 * Validator for dialects that have no dedicated one: reports what the DDL
 * parser could not read, with line numbers.
 */
export const validateWithDDLParser = (
    sql: string,
    databaseType: DatabaseType
): ValidationResult => {
    if (!sql.trim()) {
        return {
            isValid: false,
            errors: [
                {
                    line: 1,
                    message: 'SQL script is empty',
                    type: 'syntax',
                    suggestion: 'Add CREATE TABLE statements to import',
                },
            ],
            warnings: [],
            tableCount: 0,
        };
    }

    const ddl = parseDDL(sql, databaseType);
    const tableCount = ddl.tables.filter((table) => !table.isView).length;
    const viewCount = ddl.tables.length - tableCount;
    const toError = ({ line, message }: { line: number; message: string }) => ({
        line,
        message,
        type: 'syntax' as const,
    });
    const fatal = ddl.problems.filter((problem) => problem.fatal);
    if (fatal.length > 0) {
        return {
            isValid: false,
            errors: fatal.map(toError),
            warnings: [],
            tableCount,
            viewCount,
        };
    }
    const errors: ValidationResult['errors'] = ddl.problems.map(toError);
    if (ddl.tables.length === 0 && errors.length === 0) {
        errors.push({
            line: 1,
            message: 'No CREATE TABLE or CREATE VIEW statement was found',
            type: 'syntax',
            suggestion: 'Paste the DDL of the tables to import',
        });
    }

    return {
        // Problems are fatal only when nothing could be read
        isValid: ddl.tables.length > 0,
        errors: ddl.tables.length > 0 ? [] : errors,
        warnings: [
            ...(ddl.tables.length > 0 ? errors : []).map((error) => ({
                message: `Line ${error.line}: ${error.message}`,
                type: 'data_loss' as const,
            })),
            ...ddl.warnings.map((message) => ({
                message,
                type: 'data_loss' as const,
            })),
        ],
        tableCount,
        viewCount,
        relationshipCount: ddl.foreignKeys.length,
    };
};
