import { useTranslation } from 'react-i18next';
import {
    Braces,
    CodeXml,
    DatabaseZap,
    FileCode2,
    FolderSearch,
} from 'lucide-react';
import { useDiagram } from '@/hooks/use-diagram';
import { useDialog } from '@/hooks/use-dialog';
import type { ImportMethod } from '@/lib/import-method/import-method';
import { importMetadataScripts } from '@/lib/data/import-metadata/scripts/scripts';
import type { MenuEntry } from './menu-entries';

export const useImportEntries = (): MenuEntry[] => {
    const { databaseType, readonly } = useDiagram();
    const { openImportDatabaseDialog, openImportDiagramDialog } = useDialog();
    const { t } = useTranslation();

    const hasMetadataQuery = !!importMetadataScripts[databaseType]();
    const importWith = (
        initialImportMethod?: ImportMethod,
        startsWithProject = false
    ) =>
        openImportDatabaseDialog({
            databaseType,
            importMethods: hasMetadataQuery
                ? ['query', 'ddl', 'dbml']
                : ['ddl', 'dbml'],
            initialImportMethod,
            startsWithProject,
        });

    return [
        {
            type: 'action',
            label: t('menu.actions.import_project'),
            icon: FolderSearch,
            onSelect: () => importWith(undefined, true),
            disabled: readonly,
        },
        { type: 'separator' },
        {
            type: 'action',
            label: 'SQL',
            icon: FileCode2,
            onSelect: () => importWith('ddl'),
            disabled: readonly,
        },
        {
            type: 'action',
            label: 'DBML',
            icon: CodeXml,
            onSelect: () => importWith('dbml'),
            disabled: readonly,
        },
        ...(hasMetadataQuery
            ? [
                  {
                      type: 'action',
                      label: t('menu.actions.import_metadata_query'),
                      icon: DatabaseZap,
                      onSelect: () => importWith('query'),
                      disabled: readonly,
                  } satisfies MenuEntry,
              ]
            : []),
        { type: 'separator' },
        {
            type: 'action',
            label: 'JSON',
            icon: Braces,
            onSelect: () => openImportDiagramDialog({}),
        },
    ];
};
