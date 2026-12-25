import React, { useId } from 'react';
import {
    Braces,
    CodeXml,
    DatabaseZap,
    FileCode2,
    FolderSearch,
    SquareDashed,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppLogo } from '@/components/app-logo/app-logo';
import { Button } from '@/components/button/button';
import {
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/dialog/dialog';
import { useDialog } from '@/hooks/use-dialog';
import { APP_NAME } from '@/lib/app-info';
import { databaseTypeToLabelMap } from '@/lib/databases';
import type { DatabaseEdition } from '@/lib/domain/database-edition';
import {
    databaseEditionToLabelMap,
    databaseTypeToEditionMap,
} from '@/lib/domain/database-edition';
import type { DatabaseType } from '@/lib/domain/database-type';
import type { ImportMethod } from '@/lib/import-method/import-method';
import { largeDialogHeader } from '../../common/large-dialog';
import { StepNumber } from '../../common/steps/steps';
import { DatabaseList } from './database-list';
import { StartOption } from './start-option';

export interface StartDiagramProps {
    databaseType: DatabaseType;
    setDatabaseType: (databaseType: DatabaseType) => void;
    isFirstVisit: boolean;
    onCreateEmpty: () => void;
    onImport: (
        method: ImportMethod | 'project',
        edition?: DatabaseEdition
    ) => void;
}

/** The first screen of the app: which database, and what to begin with. */
export const StartDiagram: React.FC<StartDiagramProps> = ({
    databaseType,
    setDatabaseType,
    isFirstVisit,
    onCreateEmpty,
    onImport,
}) => {
    const { t } = useTranslation();
    const { openImportDiagramDialog } = useDialog();
    const id = useId();
    const editions = databaseTypeToEditionMap[databaseType];

    return (
        <>
            <DialogHeader className={largeDialogHeader}>
                {isFirstVisit ? (
                    <div className="flex items-center gap-3.5">
                        <AppLogo iconOnly iconClassName="size-10" />
                        <div>
                            <DialogTitle>
                                {t('new_diagram_dialog.welcome.title', {
                                    appName: APP_NAME,
                                })}
                            </DialogTitle>
                            <DialogDescription>
                                {t('new_diagram_dialog.welcome.description')}
                            </DialogDescription>
                        </div>
                    </div>
                ) : (
                    <>
                        <DialogTitle>
                            {t('new_diagram_dialog.title')}
                        </DialogTitle>
                        <DialogDescription>
                            {t(
                                'new_diagram_dialog.database_selection.description'
                            )}
                        </DialogDescription>
                    </>
                )}
            </DialogHeader>
            <div className="min-h-0 flex-1 max-md:overflow-y-auto md:grid md:grid-cols-[18rem_1fr]">
                <section className="flex min-h-0 flex-col bg-muted/50 max-md:border-b md:border-r">
                    <h3
                        id={`${id}-database`}
                        className="flex items-center gap-2.5 px-5 pt-5 pb-3 text-sm font-medium"
                    >
                        <StepNumber number={1} />
                        {t('new_diagram_dialog.database_selection.title')}
                    </h3>
                    <div className="min-h-0 flex-1 px-3 pt-0.5 pb-3 md:overflow-y-auto md:overscroll-contain">
                        <DatabaseList
                            aria-labelledby={`${id}-database`}
                            databaseType={databaseType}
                            onChange={setDatabaseType}
                            onDoubleClick={() => onImport('query')}
                        />
                    </div>
                </section>
                <section className="min-h-0 p-5 md:overflow-y-auto md:px-6">
                    <h3
                        id={`${id}-start`}
                        className="mb-3 flex items-center gap-2.5 text-sm font-medium"
                    >
                        <StepNumber number={2} />
                        {t('new_diagram_dialog.start.title')}
                    </h3>
                    <ul
                        aria-labelledby={`${id}-start`}
                        className="flex flex-col gap-2.5"
                    >
                        <StartOption
                            primary
                            icon={SquareDashed}
                            title={t('new_diagram_dialog.empty_diagram')}
                            description={t(
                                'new_diagram_dialog.start.empty_description'
                            )}
                            onClick={onCreateEmpty}
                        />
                        <StartOption
                            icon={FolderSearch}
                            title={t('new_diagram_dialog.start.project')}
                            description={t(
                                'new_diagram_dialog.start.project_description'
                            )}
                            onClick={() => onImport('project')}
                        />
                        <StartOption
                            icon={DatabaseZap}
                            title={t('new_diagram_dialog.methods.query')}
                            description={t(
                                'new_diagram_dialog.start.query_description',
                                {
                                    database:
                                        databaseTypeToLabelMap[databaseType],
                                }
                            )}
                            onClick={() => onImport('query')}
                        >
                            {editions.length > 0 ? (
                                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                                    {t(
                                        'new_diagram_dialog.start.query_editions'
                                    )}
                                    {editions.map((edition) => (
                                        <Button
                                            key={edition}
                                            type="button"
                                            variant="outline"
                                            className="relative h-7 px-2.5 text-xs max-md:h-10 max-md:px-3.5"
                                            onClick={() =>
                                                onImport('query', edition)
                                            }
                                        >
                                            {databaseEditionToLabelMap[edition]}
                                        </Button>
                                    ))}
                                </div>
                            ) : null}
                        </StartOption>
                        <StartOption
                            icon={FileCode2}
                            title={t('new_diagram_dialog.methods.ddl')}
                            extension=".sql"
                            description={t(
                                'new_diagram_dialog.start.ddl_description'
                            )}
                            onClick={() => onImport('ddl')}
                        />
                        <StartOption
                            icon={CodeXml}
                            title={t('new_diagram_dialog.methods.dbml')}
                            extension=".dbml"
                            description={t(
                                'new_diagram_dialog.start.dbml_description'
                            )}
                            onClick={() => onImport('dbml')}
                        />
                        <StartOption
                            icon={Braces}
                            title={t('new_diagram_dialog.import_from_file')}
                            extension=".json"
                            description={t(
                                'new_diagram_dialog.start.json_description'
                            )}
                            onClick={() => openImportDiagramDialog({})}
                        />
                    </ul>
                </section>
            </div>
        </>
    );
};
