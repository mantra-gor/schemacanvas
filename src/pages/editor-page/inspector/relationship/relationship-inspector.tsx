import React from 'react';
import { useReactFlow } from '@xyflow/react';
import { ArrowDownUp, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { CardinalityPicker } from '@/components/cardinality-picker/cardinality-picker';
import { RelationshipLine } from '@/components/cardinality-picker/relationship-line';
import { ObjectChip } from '@/components/object-chip/object-chip';
import { ReferentialActionSelect } from '@/components/relationship-selects/relationship-selects';
import { useDiagram } from '@/hooks/use-diagram';
import { useFocusOn } from '@/hooks/use-focus-on';
import { useForeignKeyEditor } from '@/hooks/use-foreign-key-editor';
import { databaseTypeToLabelMap } from '@/lib/databases';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import { determineRelationshipType } from '@/lib/domain/db-relationship';
import {
    databaseSupportsForeignKeys,
    supportsReferentialActions,
} from '@/lib/relationships/relationship-utils';
import { getForeignKeySide } from '../foreign-keys';
import { headerChip, panelField } from '../parts/styles';
import { InspectorHeader } from '../parts/inspector-header';
import { InspectorBody, Property, Section } from '../parts/inspector-layout';
import { TableCard } from '../parts/table-card';

const text = 'side_panel.refs_section.relationship';

const events = [
    ['onDelete', 'on_delete'],
    ['onUpdate', 'on_update'],
] as const;

export interface RelationshipInspectorProps {
    relationship: DBRelationship;
}

/** The properties of a relationship, with all columns of a composite key. */
export const RelationshipInspector: React.FC<RelationshipInspectorProps> = ({
    relationship,
}) => {
    const { t } = useTranslation();
    const { databaseType, readonly, removeRelationships } = useDiagram();
    const {
        members,
        rename,
        setCardinality,
        switchTables,
        setReferentialAction,
    } = useForeignKeyEditor(relationship);
    const { focusOnRelationship } = useFocusOn();
    const { deleteElements } = useReactFlow();

    const { sourceTableId, targetTableId } = relationship;
    const foreignKeySide = getForeignKeySide(relationship);
    const hasActions = supportsReferentialActions(relationship, databaseType);

    const remove = () => {
        const ids = members.map((member) => member.id);
        void removeRelationships(ids);
        void deleteElements({ edges: ids.map((id) => ({ id })) });
    };

    return (
        <>
            <InspectorHeader
                icon={<ObjectChip kind="relationship" className={headerChip} />}
                kind={t('add_objects.relationship')}
                name={relationship.name}
                onRename={rename}
                onShowOnCanvas={() =>
                    focusOnRelationship(
                        relationship.id,
                        sourceTableId,
                        targetTableId
                    )
                }
                menu={
                    readonly
                        ? []
                        : [
                              {
                                  type: 'action',
                                  label: t(`${text}.switch_tables`),
                                  icon: ArrowDownUp,
                                  onSelect: () => void switchTables(),
                              },
                              { type: 'separator' },
                              {
                                  type: 'action',
                                  label: t(`${text}.delete_relationship`),
                                  icon: Trash2,
                                  onSelect: remove,
                                  destructive: true,
                              },
                          ]
                }
            />
            <InspectorBody>
                <div>
                    <TableCard
                        tableId={sourceTableId}
                        fieldIds={members.map((m) => m.sourceFieldId)}
                        isForeignKey={foreignKeySide === 'source'}
                    />
                    <div className="flex h-12 items-center justify-end">
                        <span className="flex h-12 flex-1 items-center">
                            <RelationshipLine
                                source={relationship.sourceCardinality}
                                target={relationship.targetCardinality}
                                className="h-3.5 w-12 rotate-90 text-line-active"
                            />
                        </span>
                        {!readonly ? (
                            <Button
                                variant="ghost"
                                size="sm"
                                className="px-2 max-md:h-10"
                                onClick={switchTables}
                            >
                                <ArrowDownUp />
                                {t(`${text}.switch_tables`)}
                            </Button>
                        ) : null}
                    </div>
                    <TableCard
                        tableId={targetTableId}
                        fieldIds={members.map((m) => m.targetFieldId)}
                        isForeignKey={foreignKeySide === 'target'}
                    />
                    {members.length > 1 ? (
                        <p className="pt-2 text-xs text-muted-foreground">
                            {t(`${text}.composite`, { count: members.length })}
                        </p>
                    ) : null}
                </div>
                <Section title={t(`${text}.cardinality`)}>
                    <CardinalityPicker
                        aria-label={t(`${text}.cardinality`)}
                        value={determineRelationshipType(relationship)}
                        onChange={setCardinality}
                        disabled={readonly}
                    />
                </Section>
                <Section title={t('inspector.when_referenced_row_changes')}>
                    {databaseSupportsForeignKeys(databaseType) ? (
                        events.map(([event, key]) => (
                            <Property
                                key={event}
                                label={t(`referential_actions.${key}`)}
                            >
                                <ReferentialActionSelect
                                    value={
                                        hasActions ? relationship[event] : null
                                    }
                                    onChange={(action) =>
                                        setReferentialAction(event, action)
                                    }
                                    disabled={readonly || !hasActions}
                                    aria-label={t(`referential_actions.${key}`)}
                                    className={panelField}
                                />
                            </Property>
                        ))
                    ) : (
                        <p className="text-xs text-muted-foreground">
                            {t('referential_actions.unsupported', {
                                database: databaseTypeToLabelMap[databaseType],
                            })}
                        </p>
                    )}
                    {databaseSupportsForeignKeys(databaseType) &&
                    !hasActions ? (
                        <p className="text-xs text-muted-foreground">
                            {t('referential_actions.many_to_many')}
                        </p>
                    ) : null}
                </Section>
            </InspectorBody>
        </>
    );
};
