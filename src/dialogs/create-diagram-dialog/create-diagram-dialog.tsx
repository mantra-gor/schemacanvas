import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent } from '@/components/dialog/dialog';
import { useDiagram } from '@/hooks/use-diagram';
import { useConfig } from '@/hooks/use-config';
import { useDialog } from '@/hooks/use-dialog';
import { useStorage } from '@/hooks/use-storage';
import type { SelectedTable } from '@/lib/data/import-metadata/filter-metadata';
import { filterMetadataByTables } from '@/lib/data/import-metadata/filter-metadata';
import { loadFromDatabaseMetadata } from '@/lib/data/import-metadata/import';
import type { DatabaseMetadata } from '@/lib/data/import-metadata/metadata-types/database-metadata';
import { sqlImportToDiagram } from '@/lib/data/sql-import';
import {
    defaultDBMLDiagramName,
    importDBMLToDiagram,
} from '@/lib/dbml/dbml-import/dbml-import';
import type { DatabaseEdition } from '@/lib/domain/database-edition';
import { DatabaseType } from '@/lib/domain/database-type';
import type { Diagram } from '@/lib/domain/diagram';
import type { ImportMethod } from '@/lib/import-method/import-method';
import { generateDiagramId } from '@/lib/utils';
import type { BaseDialogProps } from '../common/base-dialog-props';
import { ImportDatabase } from '../common/import-database/import-database';
import { largeDialog } from '../common/large-dialog';
import { MAX_TABLES_WITHOUT_SHOWING_FILTER } from '../common/select-tables/constants';
import { SelectTables } from '../common/select-tables/select-tables';
import { CreateDiagramDialogStep } from './create-diagram-dialog-step';
import { StartDiagram } from './start-diagram/start-diagram';

export interface CreateDiagramDialogProps extends BaseDialogProps {}

const FIRST_DATABASE = DatabaseType.POSTGRESQL;

export const CreateDiagramDialog: React.FC<CreateDiagramDialogProps> = ({
    dialog,
}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { diagramId } = useDiagram();
    const { closeCreateDiagramDialog } = useDialog();
    const { updateConfig } = useConfig();
    const { listDiagrams, addDiagram } = useStorage();

    const [step, setStep] = useState(CreateDiagramDialogStep.START);
    const [databaseType, setDatabaseType] =
        useState<DatabaseType>(FIRST_DATABASE);
    const [databaseEdition, setDatabaseEdition] = useState<DatabaseEdition>();
    const [importMethod, setImportMethod] = useState<ImportMethod>('query');
    const [isProjectShown, setIsProjectShown] = useState(false);
    const [scriptResult, setScriptResult] = useState('');
    const [parsedMetadata, setParsedMetadata] = useState<DatabaseMetadata>();
    const [diagramNumber, setDiagramNumber] = useState(1);
    const [isCreating, setIsCreating] = useState(false);

    useEffect(() => {
        if (!dialog.open) return;
        setStep(CreateDiagramDialogStep.START);
        setDatabaseType(FIRST_DATABASE);
        setDatabaseEdition(undefined);
        setImportMethod('query');
        setScriptResult('');
        setParsedMetadata(undefined);
        setIsCreating(false);

        const fetchDiagrams = async () => {
            const diagrams = await listDiagrams();
            setDiagramNumber(diagrams.length + 1);
        };
        fetchDiagrams();
    }, [dialog.open, listDiagrams]);

    const hasExistingDiagram = (diagramId ?? '').trim().length !== 0;

    /** Stores what `build` returns and opens it. Only once at a time. */
    const createDiagram = useCallback(
        async (build: () => Diagram | Promise<Diagram>) => {
            if (isCreating) return;
            setIsCreating(true);
            try {
                const diagram = await build();
                // Without a filter only the first schema would be shown
                await addDiagram({ diagram, filter: {} });
                await updateConfig({
                    config: { defaultDiagramId: diagram.id },
                });
                closeCreateDiagramDialog();
                navigate(`/diagrams/${diagram.id}`);
            } catch (error) {
                setIsCreating(false);
                throw error;
            }
        },
        [
            isCreating,
            addDiagram,
            updateConfig,
            closeCreateDiagramDialog,
            navigate,
        ]
    );

    const takeDatabase = useCallback(
        (databaseType: DatabaseType, databaseEdition?: DatabaseEdition) => {
            setDatabaseType(databaseType);
            setDatabaseEdition(databaseEdition);
        },
        []
    );

    const createEmptyDiagram = () =>
        createDiagram(() => ({
            id: generateDiagramId(),
            name: `Diagram ${diagramNumber}`,
            databaseType,
            databaseEdition,
            createdAt: new Date(),
            updatedAt: new Date(),
        }));

    const importNewDiagram = ({
        selectedTables,
        databaseMetadata,
    }: {
        selectedTables?: SelectedTable[];
        databaseMetadata?: DatabaseMetadata;
    }) =>
        createDiagram(async () => {
            if (databaseMetadata) {
                return loadFromDatabaseMetadata({
                    databaseType,
                    databaseMetadata: selectedTables
                        ? filterMetadataByTables({
                              metadata: databaseMetadata,
                              selectedTables,
                          })
                        : databaseMetadata,
                    diagramNumber,
                    databaseEdition,
                });
            }
            if (importMethod === 'ddl') {
                return sqlImportToDiagram({
                    sqlContent: scriptResult,
                    sourceDatabaseType: databaseType,
                    targetDatabaseType: databaseType,
                });
            }
            const diagram = await importDBMLToDiagram(scriptResult, {
                databaseType,
            });
            return diagram.name === defaultDBMLDiagramName
                ? { ...diagram, name: `Diagram ${diagramNumber}` }
                : diagram;
        });

    const importOrSelectTables = async (
        databaseMetadata?: DatabaseMetadata
    ) => {
        const count = databaseMetadata
            ? databaseMetadata.tables.length + databaseMetadata.views.length
            : 0;
        if (count > MAX_TABLES_WITHOUT_SHOWING_FILTER) {
            setParsedMetadata(databaseMetadata);
            setStep(CreateDiagramDialogStep.SELECT_TABLES);
            return;
        }
        await importNewDiagram({ databaseMetadata });
    };

    return (
        <Dialog
            {...dialog}
            onOpenChange={(open) => {
                if (!open && hasExistingDiagram && !isCreating) {
                    closeCreateDiagramDialog();
                }
            }}
        >
            <DialogContent
                className={largeDialog}
                showClose={hasExistingDiagram}
                onInteractOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => {
                    // Escape must not throw away a pasted script
                    if (step !== CreateDiagramDialogStep.START) {
                        e.preventDefault();
                    }
                }}
            >
                {step === CreateDiagramDialogStep.START ? (
                    <StartDiagram
                        databaseType={databaseType}
                        setDatabaseType={setDatabaseType}
                        isFirstVisit={!hasExistingDiagram}
                        onCreateEmpty={createEmptyDiagram}
                        onImport={(method, edition) => {
                            setIsProjectShown(method === 'project');
                            setImportMethod(
                                method === 'project' ? 'query' : method
                            );
                            setDatabaseEdition(edition);
                            setStep(CreateDiagramDialogStep.IMPORT_DATABASE);
                        }}
                    />
                ) : step === CreateDiagramDialogStep.IMPORT_DATABASE ? (
                    <ImportDatabase
                        title={t('new_diagram_dialog.import_database.title')}
                        description={t(
                            'new_diagram_dialog.import_database.description'
                        )}
                        databaseType={databaseType}
                        databaseEdition={databaseEdition}
                        setDatabaseEdition={setDatabaseEdition}
                        importMethod={importMethod}
                        setImportMethod={setImportMethod}
                        scriptResult={scriptResult}
                        setScriptResult={setScriptResult}
                        onImport={importOrSelectTables}
                        isProjectShown={isProjectShown}
                        setIsProjectShown={setIsProjectShown}
                        onDatabaseFound={takeDatabase}
                        onCreateEmptyDiagram={createEmptyDiagram}
                        goBack={() => {
                            setDatabaseEdition(undefined);
                            setStep(CreateDiagramDialogStep.START);
                        }}
                    />
                ) : (
                    <SelectTables
                        databaseMetadata={parsedMetadata}
                        onImport={importNewDiagram}
                        onBack={() =>
                            setStep(CreateDiagramDialogStep.IMPORT_DATABASE)
                        }
                    />
                )}
            </DialogContent>
        </Dialog>
    );
};
