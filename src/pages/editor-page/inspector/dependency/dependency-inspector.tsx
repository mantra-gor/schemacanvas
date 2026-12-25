import React from 'react';
import { useReactFlow } from '@xyflow/react';
import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ObjectChip } from '@/components/object-chip/object-chip';
import { useDiagram } from '@/hooks/use-diagram';
import { useFocusOn } from '@/hooks/use-focus-on';
import type { DBDependency } from '@/lib/domain/db-dependency';
import { InspectorHeader } from '../parts/inspector-header';
import { InspectorBody } from '../parts/inspector-layout';
import { TableCard } from '../parts/table-card';
import { headerChip } from '../parts/styles';

export interface DependencyInspectorProps {
    dependency: DBDependency;
}

/** Which view reads from which table. */
export const DependencyInspector: React.FC<DependencyInspectorProps> = ({
    dependency,
}) => {
    const { t } = useTranslation();
    const { getTable, readonly, removeDependency } = useDiagram();
    const { focusOnRelationship } = useFocusOn();
    const { deleteElements } = useReactFlow();
    const { id, tableId, dependentTableId } = dependency;

    const remove = () => {
        void removeDependency(id);
        void deleteElements({ edges: [{ id }] });
    };

    return (
        <>
            <InspectorHeader
                icon={<ObjectChip kind="dependency" className={headerChip} />}
                kind={t('add_objects.dependency')}
                name={`${getTable(dependentTableId)?.name} → ${getTable(tableId)?.name}`}
                onShowOnCanvas={() =>
                    focusOnRelationship(id, tableId, dependentTableId)
                }
                menu={
                    readonly
                        ? []
                        : [
                              {
                                  type: 'action',
                                  label: t(
                                      'side_panel.refs_section.dependency.delete_dependency'
                                  ),
                                  icon: Trash2,
                                  onSelect: remove,
                                  destructive: true,
                              },
                          ]
                }
            />
            <InspectorBody className="gap-0">
                <TableCard tableId={dependentTableId} />
                <div className="ml-6 flex h-12 shrink-0 items-center border-l border-dashed border-line-active pl-4 text-xs text-muted-foreground">
                    {t('inspector.reads_from')}
                </div>
                <TableCard tableId={tableId} />
            </InspectorBody>
        </>
    );
};
