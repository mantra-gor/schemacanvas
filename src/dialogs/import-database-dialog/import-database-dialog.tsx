import { Dialog, DialogContent } from '@/components/dialog/dialog';
import { useDialog } from '@/hooks/use-dialog';
import type { DatabaseType } from '@/lib/domain/database-type';
import React, { useCallback, useEffect, useState } from 'react';
import { ImportDatabase } from '../common/import-database/import-database';
import type { DatabaseEdition } from '@/lib/domain/database-edition';
import type { DatabaseMetadata } from '@/lib/data/import-metadata/metadata-types/database-metadata';
import type { Diagram } from '@/lib/domain/diagram';
import { loadFromDatabaseMetadata } from '@/lib/data/import-metadata/import';
import { useDiagram } from '@/hooks/use-diagram';
import { useCanvas } from '@/hooks/use-canvas';
import { useReactFlow } from '@xyflow/react';
import { getTableRect } from '@/lib/domain/db-table';
import { getBoundingRect } from '@/lib/utils/rect-utils';
import { useTranslation } from 'react-i18next';
import type { BaseDialogProps } from '../common/base-dialog-props';
import { largeDialog } from '../common/large-dialog';
import { sqlImportToDiagramWithWarnings } from '@/lib/data/sql-import';
import { useToast } from '@/components/toast/use-toast';
import { importDBML } from '@/lib/dbml/dbml-import/dbml-import';
import type { ImportMethod } from '@/lib/import-method/import-method';

export interface ImportDatabaseDialogProps extends BaseDialogProps {
    databaseType: DatabaseType;
    importMethods?: ImportMethod[];
    initialImportMethod?: ImportMethod;
    /** Starts with what the project has */
    startsWithProject?: boolean;
}

const defaultImportMethods: ImportMethod[] = ['query', 'ddl', 'dbml'];

export const ImportDatabaseDialog: React.FC<ImportDatabaseDialogProps> = ({
    dialog,
    databaseType,
    importMethods = defaultImportMethods,
    initialImportMethod,
    startsWithProject = false,
}) => {
    const [isProjectShown, setIsProjectShown] = useState(startsWithProject);
    const [importMethod, setImportMethod] = useState<ImportMethod>(
        initialImportMethod ?? importMethods[0]
    );
    const { closeImportDatabaseDialog } = useDialog();
    const {
        addDiagramElements,
        diagramName,
        tables: existingTables,
        areas,
        notes,
        customTypes: existingCustomTypes,
    } = useDiagram();
    const { requestSelection } = useCanvas();
    const { fitView } = useReactFlow();
    const [scriptResult, setScriptResult] = useState('');
    const { toast } = useToast();
    const { t } = useTranslation();
    const [databaseEdition, setDatabaseEdition] = useState<
        DatabaseEdition | undefined
    >();

    useEffect(() => {
        setDatabaseEdition(undefined);
    }, [databaseType]);

    useEffect(() => {
        if (!dialog.open) return;
        setDatabaseEdition(undefined);
        setScriptResult('');
        setImportMethod(initialImportMethod ?? importMethods[0]);
        setIsProjectShown(startsWithProject);
    }, [dialog.open, importMethods, initialImportMethod, startsWithProject]);

    const importDatabase = useCallback(
        async (databaseMetadata?: DatabaseMetadata) => {
            let diagram: Diagram | undefined;
            const warnings: string[] = [];

            if (databaseMetadata) {
                diagram = await loadFromDatabaseMetadata({
                    databaseType,
                    databaseMetadata,
                    warnings,
                    databaseEdition,
                });
            } else if (importMethod === 'ddl') {
                const result = await sqlImportToDiagramWithWarnings({
                    sqlContent: scriptResult,
                    sourceDatabaseType: databaseType,
                    targetDatabaseType: databaseType,
                });
                diagram = result.diagram;
                warnings.push(...result.warnings);
            } else {
                const result = await importDBML(scriptResult, { databaseType });
                diagram = result.diagram;
                warnings.push(...result.warnings);
            }

            if ((diagram.tables?.length ?? 0) === 0) {
                // The dialog shows this instead of silently doing nothing
                throw new Error(t('import_database_dialog.nothing_to_import'));
            }

            // Close dialog immediately to prevent re-render blocking
            closeImportDatabaseDialog();

            // To the right of everything that is already on the canvas
            const occupied = getBoundingRect([
                ...existingTables.map(getTableRect),
                ...areas,
                ...notes,
            ]);
            const imported = getBoundingRect(
                diagram.tables!.map(getTableRect)
            )!;
            const offset = occupied
                ? {
                      x: occupied.x + occupied.width + 150 - imported.x,
                      y: occupied.y - imported.y,
                  }
                : { x: 0, y: 0 };
            const positionedTables = diagram.tables!.map((table) => ({
                ...table,
                x: table.x + offset.x,
                y: table.y + offset.y,
            }));

            const knownTypes = new Set(
                existingCustomTypes.map((type) =>
                    `${type.schema ?? ''}.${type.name}`.toLowerCase()
                )
            );
            const newCustomTypes = (diagram.customTypes ?? []).filter(
                (type) =>
                    !knownTypes.has(
                        `${type.schema ?? ''}.${type.name}`.toLowerCase()
                    )
            );

            // Use queueMicrotask to defer work after dialog closes but before next paint
            queueMicrotask(async () => {
                const tableIds = positionedTables.map((table) => table.id);
                // One undo step brings the diagram back to before the import
                await addDiagramElements({
                    tables: positionedTables,
                    relationships: diagram.relationships ?? [],
                    dependencies: diagram.dependencies ?? [],
                    customTypes: newCustomTypes,
                });
                // Once the new tables have a size and the filter shows them. The
                // canvas fits a changed filter after 500 ms, this comes last.
                setTimeout(() => {
                    requestSelection(tableIds);
                    fitView({
                        nodes: tableIds.map((id) => ({ id })),
                        duration: 500,
                        padding: 0.2,
                        maxZoom: 0.8,
                    });
                }, 600);
                if (warnings.length > 0) {
                    toast({
                        title: t('import_database_dialog.warnings_title', {
                            count: warnings.length,
                        }),
                        description: (
                            <span className="whitespace-pre-line">
                                {[
                                    ...warnings.slice(0, 5),
                                    ...(warnings.length > 5 ? ['…'] : []),
                                ].join('\n')}
                            </span>
                        ),
                    });
                }
            });
        },
        [
            importMethod,
            databaseEdition,
            databaseType,
            scriptResult,
            addDiagramElements,
            requestSelection,
            fitView,
            existingCustomTypes,
            closeImportDatabaseDialog,
            existingTables,
            areas,
            notes,
            t,
            toast,
        ]
    );

    // Escape or a click beside the dialog must not throw away a pasted script
    const keepScript = (event: Event) => {
        if (scriptResult.trim()) event.preventDefault();
    };

    return (
        <Dialog
            {...dialog}
            onOpenChange={(open) => {
                if (!open) {
                    closeImportDatabaseDialog();
                }
            }}
        >
            <DialogContent
                className={largeDialog}
                showClose
                onEscapeKeyDown={keepScript}
                onInteractOutside={keepScript}
            >
                <ImportDatabase
                    databaseType={databaseType}
                    databaseEdition={databaseEdition}
                    setDatabaseEdition={setDatabaseEdition}
                    onImport={importDatabase}
                    scriptResult={scriptResult}
                    setScriptResult={setScriptResult}
                    title={t('import_database_dialog.title', { diagramName })}
                    description={t('import_database_dialog.description')}
                    importMethod={importMethod}
                    setImportMethod={setImportMethod}
                    importMethods={importMethods}
                    isProjectShown={isProjectShown}
                    setIsProjectShown={setIsProjectShown}
                />
            </DialogContent>
        </Dialog>
    );
};
