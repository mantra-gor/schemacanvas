import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { ColorSwatches } from '@/components/color-picker/color-swatches';
import { DraftTextarea } from '@/components/draft-input/draft-input';
import { useDiagram } from '@/hooks/use-diagram';
import { materializedViewColor, viewColor } from '@/lib/colors';
import { defaultSchemas } from '@/lib/data/default-schemas';
import { DatabaseType } from '@/lib/domain/database-type';
import type { DBTable } from '@/lib/domain/db-table';
import { panelTextarea } from '../parts/styles';
import { Flag } from '../parts/flag';
import { InspectorBody, Property, Section } from '../parts/inspector-layout';
import { ObjectLink } from '../parts/object-link';
import { useChangeSchema } from './use-change-schema';

/** Their views are never stored. */
const withoutMaterializedViews = [
    DatabaseType.MYSQL,
    DatabaseType.MARIADB,
    DatabaseType.SQLITE,
];

export interface InfoTabProps {
    table: DBTable;
}

/** What belongs to the table as a whole, and what it is connected with. */
export const InfoTab: React.FC<InfoTabProps> = ({ table }) => {
    const { t } = useTranslation();
    const {
        areas,
        relationships,
        dependencies,
        databaseType,
        readonly,
        updateTable,
        getTable,
        getField,
    } = useDiagram();
    const changeSchema = useChangeSchema(table);
    const schema = table.schema || defaultSchemas[databaseType];
    const area = areas.find((area) => area.id === table.parentAreaId);

    const columnName = (tableId: string, fieldId: string) =>
        getField(tableId, fieldId)?.name;
    const connections = relationships.flatMap((relationship) => {
        const { sourceTableId, sourceFieldId, targetTableId, targetFieldId } =
            relationship;
        const isSource = sourceTableId === table.id;
        if (!isSource && targetTableId !== table.id) return [];
        const [ownField, otherTableId, otherField] = isSource
            ? [sourceFieldId, targetTableId, targetFieldId]
            : [targetFieldId, sourceTableId, sourceFieldId];
        return {
            id: relationship.id,
            label: `${columnName(table.id, ownField)} → ${getTable(otherTableId)?.name}.${columnName(otherTableId, otherField)}`,
        };
    });
    const viewConnections = dependencies.flatMap(
        ({ id, tableId, dependentTableId }) => {
            const other =
                tableId === table.id
                    ? dependentTableId
                    : dependentTableId === table.id
                      ? tableId
                      : undefined;
            return other ? { id, label: getTable(other)?.name ?? '' } : [];
        }
    );

    return (
        <InspectorBody>
            {!table.isView ? (
                <Section title={t('canvas_context_menu.color')}>
                    <ColorSwatches
                        color={table.color}
                        onChange={(color) => updateTable(table.id, { color })}
                        disabled={readonly}
                    />
                </Section>
            ) : null}
            <Section title={t('side_panel.tables_section.table.comments')}>
                <DraftTextarea
                    aria-label={t('side_panel.tables_section.table.comments')}
                    value={table.comments ?? ''}
                    onCommit={(comments) =>
                        updateTable(table.id, { comments: comments || null })
                    }
                    placeholder={t(
                        'side_panel.tables_section.table.no_comments'
                    )}
                    readOnly={readonly}
                    className={panelTextarea}
                />
            </Section>
            <Section title={t('inspector.location')}>
                {schema ? (
                    <Property label={t('inspector.schema')}>
                        <div className="flex h-8 items-center gap-2 text-[13px] max-md:h-10">
                            <span className="min-w-0 flex-1 truncate">
                                {schema}
                            </span>
                            {changeSchema && !readonly ? (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-7 px-2.5 max-md:h-10"
                                    onClick={changeSchema}
                                >
                                    {t('update_table_schema_dialog.confirm')}
                                </Button>
                            ) : null}
                        </div>
                    </Property>
                ) : null}
                <Property label={t('add_objects.area')}>
                    {area ? (
                        <ObjectLink
                            object={{ kind: 'area', id: area.id }}
                            color={area.color}
                            label={area.name}
                        />
                    ) : (
                        <span className="text-[13px] leading-8">
                            {t('table_node_context_menu.no_area')}
                        </span>
                    )}
                </Property>
            </Section>
            {table.isView &&
            (table.isMaterializedView ||
                !withoutMaterializedViews.includes(databaseType)) ? (
                <Flag
                    label={t('inspector.materialized')}
                    checked={!!table.isMaterializedView}
                    onChange={(isMaterializedView) =>
                        updateTable(table.id, {
                            isMaterializedView,
                            color: isMaterializedView
                                ? materializedViewColor
                                : viewColor,
                        })
                    }
                    disabled={readonly}
                />
            ) : null}
            {connections.length > 0 ? (
                <Section title={t('side_panel.refs_section.relationships')}>
                    <ul className="-mx-1.5">
                        {connections.map(({ id, label }) => (
                            <li key={id}>
                                <ObjectLink
                                    object={{ kind: 'relationship', id }}
                                    label={label}
                                />
                            </li>
                        ))}
                    </ul>
                </Section>
            ) : null}
            {viewConnections.length > 0 ? (
                <Section title={t('side_panel.refs_section.dependencies')}>
                    <ul className="-mx-1.5">
                        {viewConnections.map(({ id, label }) => (
                            <li key={id}>
                                <ObjectLink
                                    object={{ kind: 'dependency', id }}
                                    label={label}
                                />
                            </li>
                        ))}
                    </ul>
                </Section>
            ) : null}
        </InspectorBody>
    );
};
