import React, { useCallback, useMemo } from 'react';
import { CircleAlert, Download, Table2, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import {
    CodeSnippet,
    type CodeSnippetProps,
} from '@/components/code-snippet/code-snippet';
import { DatabaseIcon } from '@/components/database-icon/database-icon';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/dialog/dialog';
import { useDiagram } from '@/hooks/use-diagram';
import { useDialog } from '@/hooks/use-dialog';
import {
    exportSQL,
    type SQLExportResult,
} from '@/lib/data/sql-export/export-sql-script';
import { databaseTypeToLabelMap } from '@/lib/databases';
import { DatabaseType } from '@/lib/domain/database-type';
import type { BaseDialogProps } from '../common/base-dialog-props';
import {
    largeDialog,
    largeDialogFooter,
    largeDialogHeader,
} from '../common/large-dialog';
import type { Diagram } from '@/lib/domain/diagram';
import { useDiagramFilter } from '@/context/diagram-filter-context/use-diagram-filter';
import {
    filterDependency,
    filterRelationship,
    filterTable,
} from '@/lib/domain/diagram-filter/filter';
import { defaultSchemas } from '@/lib/data/default-schemas';
import { downloadTextFile } from '@/lib/download';
import { cn } from '@/lib/utils';

export interface ExportSQLDialogProps extends BaseDialogProps {
    targetDatabaseType: DatabaseType;
}

const EDITOR_PROPS: CodeSnippetProps['editorProps'] = {
    options: {
        padding: { top: 10, bottom: 10 },
        scrollbar: {
            vertical: 'auto',
            horizontal: 'auto',
            verticalScrollbarSize: 8,
            horizontalScrollbarSize: 8,
        },
    },
};

export const ExportSQLDialog: React.FC<ExportSQLDialogProps> = ({
    dialog,
    targetDatabaseType,
}) => {
    const { closeExportSQLDialog } = useDialog();
    const { currentDiagram } = useDiagram();
    const { filter } = useDiagramFilter();
    const { t } = useTranslation();

    const result = useMemo<SQLExportResult | { error: string } | null>(() => {
        if (!dialog.open) {
            return null;
        }

        const filteredDiagram: Diagram = {
            ...currentDiagram,
            tables: currentDiagram.tables?.filter((table) =>
                filterTable({
                    table: {
                        id: table.id,
                        schema: table.schema,
                    },
                    filter,
                    options: {
                        defaultSchema: defaultSchemas[targetDatabaseType],
                    },
                })
            ),
            relationships: currentDiagram.relationships?.filter((rel) => {
                const sourceTable = currentDiagram.tables?.find(
                    (t) => t.id === rel.sourceTableId
                );
                const targetTable = currentDiagram.tables?.find(
                    (t) => t.id === rel.targetTableId
                );
                return (
                    sourceTable &&
                    targetTable &&
                    filterRelationship({
                        tableA: {
                            id: sourceTable.id,
                            schema: sourceTable.schema,
                        },
                        tableB: {
                            id: targetTable.id,
                            schema: targetTable.schema,
                        },
                        filter,
                        options: {
                            defaultSchema: defaultSchemas[targetDatabaseType],
                        },
                    })
                );
            }),
            dependencies: currentDiagram.dependencies?.filter((dep) => {
                const table = currentDiagram.tables?.find(
                    (t) => t.id === dep.tableId
                );
                const dependentTable = currentDiagram.tables?.find(
                    (t) => t.id === dep.dependentTableId
                );
                return (
                    table &&
                    dependentTable &&
                    filterDependency({
                        tableA: {
                            id: table.id,
                            schema: table.schema,
                        },
                        tableB: {
                            id: dependentTable.id,
                            schema: dependentTable.schema,
                        },
                        filter,
                        options: {
                            defaultSchema: defaultSchemas[targetDatabaseType],
                        },
                    })
                );
            }),
        };

        try {
            return exportSQL(filteredDiagram, targetDatabaseType);
        } catch (error) {
            console.error('Failed to export SQL', error);
            return {
                error: error instanceof Error ? error.message : String(error),
            };
        }
    }, [dialog.open, targetDatabaseType, currentDiagram, filter]);

    const sql = result && 'sql' in result ? result.sql : '';
    const warnings = result && 'warnings' in result ? result.warnings : [];
    const error = result && 'error' in result ? result.error : undefined;

    const handleDownload = useCallback(() => {
        downloadTextFile({
            content: sql,
            fileName: `${currentDiagram.name}-${targetDatabaseType}.sql`,
            mimeType: 'application/sql',
        });
    }, [sql, currentDiagram.name, targetDatabaseType]);

    return (
        <Dialog
            {...dialog}
            onOpenChange={(open) => {
                if (!open) {
                    closeExportSQLDialog();
                }
            }}
        >
            <DialogContent className={largeDialog} showClose>
                <DialogHeader
                    className={cn(
                        largeDialogHeader,
                        'flex-row items-center gap-3.5'
                    )}
                >
                    <DatabaseIcon databaseType={targetDatabaseType} size="lg" />
                    <div className="min-w-0">
                        <DialogTitle>
                            {t('export_sql_dialog.title')}
                        </DialogTitle>
                        <DialogDescription>
                            {t('export_sql_dialog.description', {
                                databaseType:
                                    targetDatabaseType === DatabaseType.GENERIC
                                        ? 'SQL'
                                        : databaseTypeToLabelMap[
                                              targetDatabaseType
                                          ],
                            })}
                        </DialogDescription>
                    </div>
                </DialogHeader>
                {warnings.length > 0 ? (
                    <div
                        className="flex max-h-36 shrink-0 gap-2.5 overflow-y-auto overscroll-contain border-b bg-warning/10 px-6 py-3 text-warning max-sm:px-5"
                        data-testid="export-sql-warnings"
                    >
                        <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                        <div className="min-w-0 flex-1 wrap-break-word">
                            <p className="text-sm font-medium">
                                {t('export_sql_dialog.warnings')}
                            </p>
                            <ul className="ml-4 list-disc text-xs/5">
                                {warnings.map((warning) => (
                                    <li key={warning}>{warning}</li>
                                ))}
                            </ul>
                        </div>
                    </div>
                ) : null}
                {error || !sql.trim() ? (
                    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-y-auto p-6 text-center text-sm">
                        {error ? (
                            <CircleAlert className="size-7 text-danger" />
                        ) : (
                            <Table2 className="size-7 text-muted-foreground" />
                        )}
                        <p className="font-medium">
                            {t(
                                error
                                    ? 'export_sql_dialog.error.message'
                                    : 'export_sql_dialog.empty'
                            )}
                        </p>
                        {error ? (
                            <p className="max-w-lg text-xs wrap-anywhere text-muted-foreground">
                                {error}
                            </p>
                        ) : null}
                    </div>
                ) : (
                    <CodeSnippet
                        className="min-h-0 flex-1 rounded-none border-0"
                        code={sql}
                        editorProps={EDITOR_PROPS}
                    />
                )}
                <DialogFooter className={cn(largeDialogFooter, 'justify-end')}>
                    <DialogClose asChild>
                        <Button type="button" variant="outline">
                            {t('dialog.close')}
                        </Button>
                    </DialogClose>
                    <Button
                        type="button"
                        onClick={handleDownload}
                        disabled={!sql.trim()}
                    >
                        <Download />
                        {t('export_sql_dialog.download')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
