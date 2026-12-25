import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { loadFromDatabaseMetadata } from '@/lib/data/import-metadata/import';
import {
    detectDatabaseType,
    parseSQLError,
    sqlImportToDiagramWithWarnings,
} from '@/lib/data/sql-import';
import { validateSQL } from '@/lib/data/sql-import/sql-validator';
import { databaseTypeToLabelMap } from '@/lib/databases';
import { importDBML } from '@/lib/dbml/dbml-import/dbml-import';
import { parseDBMLError } from '@/lib/dbml/dbml-import/dbml-import-error';
import { DatabaseType } from '@/lib/domain/database-type';
import type { ImportMethod } from '@/lib/import-method/import-method';
import { waitFor } from '@/lib/utils';
import type { ImportValidation } from './import-validation';
import { describeDiagram } from './import-validation';
import type { QueryResultProblem } from './read-query-result';
import {
    isAlike,
    QueryResultError,
    readQueryResult,
} from './read-query-result';

interface CheckResult {
    validation: ImportValidation | null;
    errorMessage: string;
    queryProblem?: QueryResultProblem['reason'];
}

const NOTHING: CheckResult = { validation: null, errorMessage: '' };

export interface ImportCheckOptions {
    text: string;
    importMethod: ImportMethod;
    databaseType: DatabaseType;
    /** Where a JSON file of the app can be opened instead. */
    jsonImportName: string;
}

/** Finds out what a text would bring into the diagram, or why it cannot. */
export const useImportCheck = ({
    text,
    importMethod,
    databaseType,
    jsonImportName,
}: ImportCheckOptions) => {
    const { t } = useTranslation();
    const [result, setResult] = useState<CheckResult>(NOTHING);
    /** False while the editor holds a newer text than the one checked last. */
    const [isChecked, setIsChecked] = useState(true);

    const describeError = useCallback(
        (error: unknown): string => {
            if (error instanceof QueryResultError) {
                const { problem } = error;
                const message = t(
                    `new_diagram_dialog.import_database.query_problem.${problem.reason}`,
                    {
                        expected: databaseTypeToLabelMap[databaseType],
                        found:
                            problem.reason === 'other_database'
                                ? problem.found
                                      .map(
                                          (type) => databaseTypeToLabelMap[type]
                                      )
                                      .join(' / ')
                                : undefined,
                        method:
                            problem.reason !== 'other_method'
                                ? undefined
                                : problem.method === 'json'
                                  ? jsonImportName
                                  : t(
                                        `new_diagram_dialog.methods.${problem.method}`
                                    ),
                    }
                );
                return problem.reason === 'not_a_result'
                    ? `${message}\n${problem.detail}`
                    : message;
            }
            return error instanceof Error && error.message
                ? error.message
                : t('new_diagram_dialog.import_database.import_failed');
        },
        [databaseType, jsonImportName, t]
    );

    useEffect(() => {
        setIsChecked(false);
        let isCurrent = true;
        const cancel = () => {
            isCurrent = false;
        };
        const finish = (result: CheckResult) => {
            if (!isCurrent) return;
            setResult(result);
            setIsChecked(true);
        };
        const accept = (validation: ImportValidation) =>
            finish({ validation, errorMessage: '' });

        if (!text.trim()) {
            finish(NOTHING);
            return;
        }

        if (importMethod === 'query') {
            const check = async () => {
                const databaseMetadata = readQueryResult(text, databaseType);
                // A big result takes a moment, so the page gets a turn
                await waitFor(0);
                if (!isCurrent) return;
                const warnings: string[] = [];
                const diagram = await loadFromDatabaseMetadata({
                    databaseType,
                    databaseMetadata,
                    warnings,
                });
                accept(describeDiagram(diagram, warnings));
            };
            check().catch((error) =>
                finish({
                    validation: null,
                    errorMessage: describeError(error),
                    queryProblem:
                        error instanceof QueryResultError
                            ? error.problem.reason
                            : undefined,
                })
            );
            return cancel;
        }

        if (importMethod === 'dbml') {
            importDBML(text, { databaseType })
                .then(({ diagram, warnings }) =>
                    accept(describeDiagram(diagram, warnings))
                )
                .catch((error) => {
                    const { message, line } = parseDBMLError(error) ?? {
                        message:
                            error instanceof Error
                                ? error.message
                                : String(error),
                        line: 1,
                    };
                    finish({
                        validation: {
                            isValid: false,
                            errors: [{ message, line, type: 'syntax' }],
                            warnings: [],
                        },
                        errorMessage: message,
                    });
                });
            return cancel;
        }

        const sqlType =
            databaseType === DatabaseType.GENERIC
                ? (detectDatabaseType(text) ?? DatabaseType.POSTGRESQL)
                : databaseType;
        const validation = validateSQL(text, sqlType);

        if (validation.fixedSQL && validation.errors.length > 0) {
            // The parser would only stumble over what can be fixed first
            finish({
                validation,
                errorMessage: t(
                    'new_diagram_dialog.import_database.syntax_errors'
                ),
            });
            return;
        }

        const found = detectDatabaseType(text);
        const otherDatabase =
            found && !isAlike(found, sqlType)
                ? t('new_diagram_dialog.import_database.other_script', {
                      found: databaseTypeToLabelMap[found],
                      expected: databaseTypeToLabelMap[sqlType],
                  })
                : undefined;

        const check = async () => {
            const { diagram, warnings } = await sqlImportToDiagramWithWarnings({
                sqlContent: text,
                sourceDatabaseType: sqlType,
                targetDatabaseType: databaseType,
            });
            accept(
                describeDiagram(diagram, [
                    ...(otherDatabase ? [otherDatabase] : []),
                    ...validation.errors.map(
                        ({ line, message }) =>
                            `${t('new_diagram_dialog.import_database.line', { line })}: ${message}`
                    ),
                    ...validation.warnings.map(({ message }) => message),
                    ...warnings,
                ])
            );
        };
        check().catch(async (importError) => {
            const { error, line, column } = await parseSQLError({
                sqlContent: text,
                sourceDatabaseType: sqlType,
            });
            const message = error ?? describeError(importError);
            finish(
                line
                    ? {
                          validation: {
                              ...validation,
                              isValid: false,
                              errors: [
                                  {
                                      line,
                                      column,
                                      message: message.replace(
                                          /^Line \d+:\s*/,
                                          ''
                                      ),
                                      type: 'parser',
                                      suggestion: otherDatabase,
                                  },
                              ],
                          },
                          errorMessage: message,
                      }
                    : {
                          validation,
                          errorMessage: [message, otherDatabase]
                              .filter(Boolean)
                              .join('\n'),
                      }
            );
        });
        return cancel;
    }, [importMethod, text, databaseType, describeError, t]);

    /** For what only shows once the import runs. */
    const reportError = useCallback(
        (error: unknown) =>
            setResult((result) => ({
                ...result,
                errorMessage: describeError(error),
            })),
        [describeError]
    );

    return { ...result, isChecked, setIsChecked, reportError };
};
