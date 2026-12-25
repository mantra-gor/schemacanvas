import React from 'react';
import { ChevronDown, FileCode2, FileImage, Import, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { DatabaseIcon } from '@/components/database-icon/database-icon';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/dropdown-menu/dropdown-menu';
import { useAddObjects } from '@/hooks/use-add-objects';
import { useDiagram } from '@/hooks/use-diagram';
import { useDialog } from '@/hooks/use-dialog';
import { databaseTypeToLabelMap } from '@/lib/databases';
import { supportsCustomTypes } from '@/lib/domain/database-capabilities';
import { databaseEditionToLabelMap } from '@/lib/domain/database-edition';
import { MenuEntries } from '../../top-bar/menu/menu-entries';
import { useImportEntries } from '../../top-bar/menu/use-import-entries';
import { InspectorHeader } from '../parts/inspector-header';
import { InspectorBody, Section } from '../parts/inspector-layout';

const actionButton = 'justify-start px-2.5 max-md:h-11';

/** The diagram as a whole, for when nothing in it is selected. */
export const DiagramOverview: React.FC = () => {
    const { t } = useTranslation();
    const {
        diagramName,
        updateDiagramName,
        currentDiagram: { databaseType, databaseEdition },
        tables,
        relationships,
        areas,
        notes,
        customTypes,
        schemas,
        readonly,
    } = useDiagram();
    const { addTable } = useAddObjects();
    const { openExportSQLDialog, openExportImageDialog } = useDialog();
    const importEntries = useImportEntries();

    const viewCount = tables.filter(({ isView }) => isView).length;
    const counts: [label: string, count: number][] = [
        [t('side_panel.tables_section.tables'), tables.length - viewCount],
        [t('inspector.views'), viewCount],
        [t('side_panel.refs_section.relationships'), relationships.length],
        [t('side_panel.visuals_section.tabs.areas'), areas.length],
        [t('side_panel.visuals_section.tabs.notes'), notes.length],
    ];
    if (supportsCustomTypes(databaseType)) {
        counts.push([
            t('side_panel.custom_types_section.custom_types'),
            customTypes.length,
        ]);
    }

    return (
        <>
            <InspectorHeader
                icon={
                    <DatabaseIcon
                        databaseType={databaseType}
                        databaseEdition={databaseEdition}
                        size="md"
                    />
                }
                kind={t('inspector.diagram')}
                name={diagramName}
                onRename={updateDiagramName}
                detail={[
                    databaseTypeToLabelMap[databaseType],
                    ...(databaseEdition
                        ? [databaseEditionToLabelMap[databaseEdition]]
                        : []),
                ].join(' · ')}
            />
            <InspectorBody>
                <dl className="grid grid-cols-3 gap-2">
                    {counts.map(([label, count]) => (
                        <div
                            key={label}
                            className="flex flex-col-reverse rounded-lg bg-muted px-2.5 py-2"
                        >
                            <dt
                                title={label}
                                className="truncate text-xs text-muted-foreground"
                            >
                                {label}
                            </dt>
                            <dd className="text-xl font-semibold tracking-tight tabular-nums">
                                {count}
                            </dd>
                        </div>
                    ))}
                </dl>
                <Section title={t('inspector.quick_actions')}>
                    <div className="grid grid-cols-2 gap-2">
                        {readonly ? null : (
                            <>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className={actionButton}
                                    onClick={addTable}
                                >
                                    <Plus />
                                    {t('side_panel.tables_section.add_table')}
                                </Button>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className={actionButton}
                                        >
                                            <Import />
                                            {t('menu.actions.import')}
                                            <ChevronDown className="ml-auto size-3.5! opacity-60" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        <MenuEntries entries={importEntries} />
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </>
                        )}
                        <Button
                            variant="outline"
                            size="sm"
                            className={actionButton}
                            onClick={() =>
                                openExportSQLDialog({
                                    targetDatabaseType: databaseType,
                                })
                            }
                        >
                            <FileCode2 />
                            {t('menu.actions.export_sql')}
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            className={actionButton}
                            onClick={() =>
                                openExportImageDialog({ format: 'png' })
                            }
                        >
                            <FileImage />
                            {t('export_image_dialog.title')}
                        </Button>
                    </div>
                </Section>
                {schemas.length > 0 ? (
                    <Section
                        title={t('inspector.schemas')}
                        count={schemas.length}
                    >
                        <ul className="divide-y rounded-lg border">
                            {schemas.map(({ id, name, tableCount }) => (
                                <li
                                    key={id}
                                    className="flex h-8 items-center justify-between gap-2 px-2.5 text-[13px]"
                                >
                                    <span title={name} className="truncate">
                                        {name}
                                    </span>
                                    <span className="text-xs text-muted-foreground tabular-nums">
                                        {tableCount}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </Section>
                ) : null}
                <p className="text-xs text-muted-foreground">
                    {t('inspector.nothing_selected')}
                </p>
            </InspectorBody>
        </>
    );
};
