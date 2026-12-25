import React from 'react';
import { useTranslation } from 'react-i18next';
import type { ImportMethod } from '@/lib/import-method/import-method';
import { DBMLInstructions } from './dbml-instructions';
import { DDLInstructions } from './ddl-instructions';
import { PillSwitch } from './pill-switch';
import type { QueryInstructionsProps } from './query-instructions';
import { QueryInstructions } from './query-instructions';

const IMPORT_METHODS: ImportMethod[] = ['query', 'ddl', 'dbml'];

export interface ImportInstructionsProps extends QueryInstructionsProps {
    importMethod: ImportMethod;
    setImportMethod: (method: ImportMethod) => void;
    importMethods?: ImportMethod[];
}

/** What to import, and how to get it. */
export const ImportInstructions: React.FC<ImportInstructionsProps> = ({
    importMethod,
    setImportMethod,
    importMethods = IMPORT_METHODS,
    ...queryProps
}) => {
    const { t } = useTranslation();

    return (
        <PillSwitch
            label={t('new_diagram_dialog.import_database.method')}
            value={importMethod}
            onChange={setImportMethod}
            options={IMPORT_METHODS.filter(
                (method) =>
                    importMethods.includes(method) ||
                    // A pasted text selects its method, offered or not
                    method === importMethod
            ).map((method) => ({
                value: method,
                label: t(`new_diagram_dialog.methods.${method}`),
            }))}
        >
            {importMethod === 'query' ? (
                <QueryInstructions {...queryProps} />
            ) : importMethod === 'ddl' ? (
                <DDLInstructions databaseType={queryProps.databaseType} />
            ) : (
                <DBMLInstructions />
            )}
        </PillSwitch>
    );
};
