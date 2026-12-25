import { useTranslation } from 'react-i18next';
import {
    Braces,
    CodeXml,
    DatabaseZap,
    FileCode2,
    FileImage,
} from 'lucide-react';
import { useDiagram } from '@/hooks/use-diagram';
import { useDialog } from '@/hooks/use-dialog';
import { useExportImage } from '@/hooks/use-export-image';
import { databaseTypeToLabelMap } from '@/lib/databases';
import type { DatabaseType } from '@/lib/domain/database-type';
import { downloadDiagramDBML } from '@/lib/dbml/dbml-export/download-dbml';
import { downloadTextFile } from '@/lib/download';
import { diagramToJSONOutput } from '@/lib/export-import-utils';
import { toast } from '@/components/toast/use-toast';
import type { MenuEntry } from './menu-entries';
import { getSQLExportTargets } from './export-targets';

export const useExportEntries = (): MenuEntry[] => {
    const { databaseType, currentDiagram } = useDiagram();
    const { openExportSQLDialog, openExportImageDialog } = useDialog();
    const { exportImage } = useExportImage();
    const { t } = useTranslation();

    const exportJSON = () =>
        downloadTextFile({
            content: diagramToJSONOutput(currentDiagram),
            fileName: `${currentDiagram.name}.json`,
            mimeType: 'application/json',
        });

    const exportDBML = () => {
        const result = downloadDiagramDBML(currentDiagram);
        if (result.error) {
            toast({
                title: t('export_dbml.failed'),
                description: result.error,
                variant: 'destructive',
            });
        } else if (result.warnings.length > 0) {
            toast({
                title: t('export_dbml.downloaded_with_warnings'),
                description: result.warnings.join('. '),
            });
        }
    };

    const sqlEntry = (targetDatabaseType: DatabaseType): MenuEntry => ({
        type: 'action',
        label: databaseTypeToLabelMap[targetDatabaseType],
        icon: FileCode2,
        onSelect: () => openExportSQLDialog({ targetDatabaseType }),
    });
    const [ownDatabase, ...otherDatabases] = getSQLExportTargets(databaseType);

    return [
        { type: 'label', label: 'SQL' },
        sqlEntry(ownDatabase),
        ...(otherDatabases.length > 0
            ? [
                  {
                      type: 'sub',
                      label: t('top_bar.other_databases'),
                      icon: DatabaseZap,
                      entries: otherDatabases.map(sqlEntry),
                  } satisfies MenuEntry,
              ]
            : []),
        { type: 'separator' },
        { type: 'label', label: t('top_bar.image') },
        {
            type: 'action',
            label: 'PNG',
            icon: FileImage,
            onSelect: () => openExportImageDialog({ format: 'png' }),
        },
        {
            type: 'action',
            label: 'JPG',
            icon: FileImage,
            onSelect: () => openExportImageDialog({ format: 'jpeg' }),
        },
        {
            type: 'action',
            label: 'SVG',
            icon: FileImage,
            onSelect: () =>
                exportImage('svg', {
                    scale: 1,
                    transparent: true,
                    includePatternBG: false,
                }),
        },
        { type: 'separator' },
        { type: 'label', label: t('top_bar.diagram_file') },
        { type: 'action', label: 'JSON', icon: Braces, onSelect: exportJSON },
        { type: 'action', label: 'DBML', icon: CodeXml, onSelect: exportDBML },
    ];
};
