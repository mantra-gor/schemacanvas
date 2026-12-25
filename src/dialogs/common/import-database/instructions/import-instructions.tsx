import React from 'react';
import { useTranslation } from 'react-i18next';
import type { ImportMethod } from '@/lib/import-method/import-method';
import { DBMLInstructions } from './dbml-instructions';
import { DDLInstructions } from './ddl-instructions';
import { PillSwitch } from './pill-switch';
import type { ProjectInstructionsProps } from './project-instructions';
import { ProjectInstructions } from './project-instructions';
import type { QueryInstructionsProps } from './query-instructions';
import { QueryInstructions } from './query-instructions';

const IMPORT_METHODS: ImportMethod[] = ['query', 'ddl', 'dbml'];
/** Not a method: what it finds is read with one of the others */
const PROJECT = 'project';

export interface ImportInstructionsProps extends QueryInstructionsProps {
    importMethod: ImportMethod;
    setImportMethod: (method: ImportMethod) => void;
    importMethods?: ImportMethod[];
    isProjectShown: boolean;
    setIsProjectShown: (isShown: boolean) => void;
    onOpenProjectSchema: ProjectInstructionsProps['onOpen'];
}

/** What to import, and how to get it. */
export const ImportInstructions: React.FC<ImportInstructionsProps> = ({
    importMethod,
    setImportMethod,
    importMethods = IMPORT_METHODS,
    isProjectShown,
    setIsProjectShown,
    onOpenProjectSchema,
    ...queryProps
}) => {
    const { t } = useTranslation();

    return (
        <PillSwitch
            label={t('new_diagram_dialog.import_database.method')}
            value={isProjectShown ? PROJECT : importMethod}
            onChange={(value) => {
                setIsProjectShown(value === PROJECT);
                if (value !== PROJECT) setImportMethod(value);
            }}
            options={[
                PROJECT,
                ...IMPORT_METHODS.filter(
                    (method) =>
                        importMethods.includes(method) ||
                        // A pasted text selects its method, offered or not
                        method === importMethod
                ),
            ].map((value) => ({
                value: value as ImportMethod | typeof PROJECT,
                label: t(`new_diagram_dialog.methods.${value}`),
            }))}
        >
            {isProjectShown ? (
                <ProjectInstructions onOpen={onOpenProjectSchema} />
            ) : importMethod === 'query' ? (
                <QueryInstructions {...queryProps} />
            ) : importMethod === 'ddl' ? (
                <DDLInstructions databaseType={queryProps.databaseType} />
            ) : (
                <DBMLInstructions />
            )}
        </PillSwitch>
    );
};
