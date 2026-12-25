import React from 'react';
import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ColorSwatches } from '@/components/color-picker/color-swatches';
import { ObjectChip } from '@/components/object-chip/object-chip';
import { useDiagram } from '@/hooks/use-diagram';
import { useFocusOn } from '@/hooks/use-focus-on';
import type { Area } from '@/lib/domain/area';
import { getTablesInArea } from '@/lib/utils/area-utils';
import { InspectorHeader } from '../parts/inspector-header';
import { InspectorBody, Section } from '../parts/inspector-layout';
import { ObjectLink } from '../parts/object-link';
import { headerChip } from '../parts/styles';

export interface AreaInspectorProps {
    area: Area;
}

/** The properties of an area, and the tables that lie in it. */
export const AreaInspector: React.FC<AreaInspectorProps> = ({ area }) => {
    const { t } = useTranslation();
    const { tables, readonly, updateArea, removeArea } = useDiagram();
    const { focusOnArea } = useFocusOn();
    const tablesInArea = getTablesInArea(area.id, tables);

    return (
        <>
            <InspectorHeader
                icon={
                    <ObjectChip
                        kind="area"
                        color={area.color}
                        className={headerChip}
                    />
                }
                kind={t('add_objects.area')}
                name={area.name}
                onRename={(name) => updateArea(area.id, { name })}
                onShowOnCanvas={() => focusOnArea(area.id)}
                menu={
                    readonly
                        ? []
                        : [
                              {
                                  type: 'action',
                                  label: t(
                                      'side_panel.areas_section.area.area_actions.delete_area'
                                  ),
                                  icon: Trash2,
                                  onSelect: () => void removeArea(area.id),
                                  destructive: true,
                              },
                          ]
                }
            />
            <InspectorBody>
                <Section title={t('canvas_context_menu.color')}>
                    <ColorSwatches
                        color={area.color}
                        onChange={(color) => updateArea(area.id, { color })}
                        disabled={readonly}
                    />
                </Section>
                <Section
                    title={t('inspector.tables_in_area')}
                    count={tablesInArea.length}
                >
                    {tablesInArea.length > 0 ? (
                        <ul className="-mx-1.5">
                            {tablesInArea.map((table) => (
                                <li key={table.id}>
                                    <ObjectLink
                                        object={{ kind: 'table', id: table.id }}
                                        icon={table.isView ? 'view' : 'table'}
                                        color={table.color}
                                        label={table.name}
                                        detail={table.fields.length}
                                    />
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-xs text-muted-foreground">
                            {t('inspector.no_tables_in_area')}
                        </p>
                    )}
                </Section>
            </InspectorBody>
        </>
    );
};
