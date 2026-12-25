import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { NodeProps, Node } from '@xyflow/react';
import { Button } from '@/components/button/button';
import { useDiagram } from '@/hooks/use-diagram';
import type { SelectBoxOption } from '@/components/select-box/select-box';
import { SelectBox } from '@/components/select-box/select-box';
import { areFieldTypesCompatible } from '@/lib/data/data-types/data-types';
import { useLayout } from '@/hooks/use-layout';
import { ArrowRight, X } from 'lucide-react';
import { generateId } from '@/lib/utils';
import type { DBField } from '@/lib/domain/db-field';
import { useCanvas } from '@/hooks/use-canvas';
import type {
    DBRelationship,
    RelationshipType,
} from '@/lib/domain/db-relationship';
import { determineCardinalities } from '@/lib/domain/db-relationship';
import { useTranslation } from 'react-i18next';
import { ObjectChip } from '@/components/object-chip/object-chip';
import { useZoom } from '../hooks/use-zoom';
import { RelationshipTypeButtons } from '../relationship-edge/relationship-type-buttons';
import { KeyBadge } from '../table-node/key-badge';
import { ToolButton } from '../tools/tool-button';

const CREATABLE_TYPES: RelationshipType[] = [
    'one_to_one',
    'one_to_many',
    'many_to_many',
];

export const CREATE_RELATIONSHIP_NODE_ID = '__create-relationship-node__';
/** The size on the screen, at every zoom. */
export const CREATE_RELATIONSHIP_CARD_WIDTH = 352;
export const CREATE_RELATIONSHIP_CARD_HEIGHT = 232;

const CREATE_NEW_FIELD_VALUE = 'CREATE_NEW';

export type CreateRelationshipNodeType = Node<
    {
        sourceTableId: string;
        targetTableId: string;
    },
    'create-relationship'
>;

export const CreateRelationshipNode: React.FC<
    NodeProps<CreateRelationshipNodeType>
> = React.memo(({ data }) => {
    const { sourceTableId, targetTableId } = data;
    const {
        getTable,
        databaseType,
        addField,
        addDiagramElements,
        relationships,
    } = useDiagram();
    const { t } = useTranslation();
    const { hideCreateRelationshipNode } = useCanvas();
    const zoom = useZoom();
    const [relationshipType, setRelationshipType] =
        useState<RelationshipType>('one_to_many');
    const { inspect } = useLayout();
    const [targetFieldId, setTargetFieldId] = useState<string | undefined>();
    const [errorMessage, setErrorMessage] = useState('');
    const [selectOpen, setSelectOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState<string>('');

    const sourceTable = useMemo(
        () => getTable(sourceTableId),
        [sourceTableId, getTable]
    );
    const targetTable = useMemo(
        () => getTable(targetTableId),
        [targetTableId, getTable]
    );

    // Get the PK field from source table
    const sourcePKField = useMemo(() => {
        if (!sourceTable) return null;
        return (
            sourceTable.fields.find((f) => f.primaryKey) ||
            sourceTable.fields[0]
        );
    }, [sourceTable]);

    // Get compatible target fields (FK columns)
    // Reset state when source or target table changes
    useEffect(() => {
        setTargetFieldId(undefined);
        setSearchTerm('');
        setErrorMessage('');
        setSelectOpen(true);
    }, [sourceTableId, targetTableId]);

    const targetFieldOptions = useMemo(() => {
        if (!targetTable || !sourcePKField) return [];

        const compatibleFields = targetTable.fields
            .filter(
                (field) =>
                    // A table may reference itself, but not a column itself.
                    !(
                        targetTable.id === sourceTable?.id &&
                        field.id === sourcePKField.id
                    ) &&
                    areFieldTypesCompatible(
                        sourcePKField.type,
                        field.type,
                        databaseType
                    )
            )
            .map(
                (field) =>
                    ({
                        label: field.name,
                        value: field.id,
                        description: `(${field.type.name})`,
                    }) as SelectBoxOption
            );

        // Add option to create a new field if user typed a custom name
        if (
            searchTerm &&
            !compatibleFields.find(
                (f) => f.label.toLowerCase() === searchTerm.toLowerCase()
            )
        ) {
            compatibleFields.push({
                label: t('canvas.create_column', { name: searchTerm }),
                value: CREATE_NEW_FIELD_VALUE,
                description: `(${sourcePKField.type.name})`,
            });
        }

        return compatibleFields;
    }, [targetTable, sourceTable, sourcePKField, databaseType, searchTerm, t]);

    // Auto-select first compatible field OR pre-populate suggested name
    useEffect(() => {
        if (targetFieldOptions.length > 0 && !targetFieldId) {
            setTargetFieldId(targetFieldOptions[0].value as string);
        } else if (
            targetFieldOptions.length === 0 &&
            !searchTerm &&
            sourceTable &&
            sourcePKField
        ) {
            // No compatible fields - suggest a field name based on source table + PK field
            const suggestedName =
                sourcePKField.name.toLowerCase() === 'id'
                    ? `${sourceTable.name}_${sourcePKField.name}`
                    : sourcePKField.name;
            setSearchTerm(suggestedName);
        }
    }, [
        targetFieldOptions.length,
        sourceTable,
        sourcePKField,
        searchTerm,
        targetFieldId,
        targetFieldOptions,
    ]);

    const handleCreate = useCallback(() => {
        if (!sourcePKField || !sourceTable) return;

        let finalTargetFieldId = targetFieldId;
        let newField: DBField | undefined;

        if (targetFieldId === CREATE_NEW_FIELD_VALUE && searchTerm) {
            newField = {
                id: generateId(),
                name: searchTerm,
                type: sourcePKField.type,
                unique: false,
                nullable: true,
                primaryKey: false,
                createdAt: Date.now(),
            };
            finalTargetFieldId = newField.id;
        }

        if (!finalTargetFieldId) {
            setErrorMessage(t('canvas.select_target_field'));
            return;
        }

        // Same naming as createRelationship: a repeated name between the
        // same tables would turn two keys into one composite key.
        const baseName = `${sourceTable.name}_${sourcePKField.name}_fk`;
        const usedNames = new Set(
            relationships
                .filter(
                    (r) =>
                        r.sourceTableId === sourceTableId &&
                        r.targetTableId === targetTableId
                )
                .map((r) => r.name)
        );
        let name = baseName;
        for (let n = 2; usedNames.has(name); n++) {
            name = `${baseName}_${n}`;
        }

        const relationship: DBRelationship = {
            id: generateId(),
            name,
            sourceSchema: sourceTable.schema,
            sourceTableId,
            targetSchema: targetTable?.schema,
            targetTableId,
            sourceFieldId: sourcePKField.id,
            targetFieldId: finalTargetFieldId,
            ...determineCardinalities(relationshipType),
            createdAt: Date.now(),
        };

        // Both start in this task, so the new column and the relationship
        // are undone together.
        const pending: Promise<void>[] = [];
        if (newField) {
            pending.push(addField(targetTableId, newField));
        }
        pending.push(addDiagramElements({ relationships: [relationship] }));
        Promise.all(pending)
            .then(() => {
                inspect({ kind: 'relationship', id: relationship.id });
                hideCreateRelationshipNode();
            })
            .catch((error) => {
                console.error(error);
                setErrorMessage(t('canvas.create_relationship_failed'));
            });
    }, [
        sourcePKField,
        sourceTable,
        targetTable,
        targetFieldId,
        searchTerm,
        sourceTableId,
        targetTableId,
        relationships,
        relationshipType,
        addField,
        addDiagramElements,
        inspect,
        hideCreateRelationshipNode,
        t,
    ]);

    // Note: Escape key handling is done in canvas.tsx to avoid duplicate listeners

    if (!sourceTable || !targetTable || !sourcePKField) {
        return null;
    }

    return (
        <div
            className="pointer-events-auto flex origin-top-left animate-in cursor-auto flex-col rounded-lg border bg-popover text-[13px] text-popover-foreground shadow-xl shadow-overlay/15 fade-in-0 zoom-in-95 dark:shadow-overlay/60"
            style={{
                width: CREATE_RELATIONSHIP_CARD_WIDTH,
                scale: `${1 / zoom}`,
            }}
            onClick={(e) => e.stopPropagation()}
        >
            {/* The header moves the card, everything else is a form */}
            <div className="flex h-10 cursor-move items-center gap-2 border-b pr-1.5 pl-3">
                <ObjectChip kind="relationship" />
                <div className="flex-1 font-semibold">
                    {t('create_relationship_dialog.title')}
                </div>
                <ToolButton
                    label={t('canvas.close')}
                    className="size-7"
                    onClick={hideCreateRelationshipNode}
                >
                    <X />
                </ToolButton>
            </div>

            <div className="nodrag flex flex-col gap-3 p-3">
                <div className="flex items-end gap-2">
                    <div className="min-w-0 flex-1">
                        <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                            <span className="truncate">{sourceTable.name}</span>
                            {sourcePKField.primaryKey ? (
                                <KeyBadge kind="primary" />
                            ) : null}
                        </div>
                        <div className="flex h-8 items-center rounded-md border bg-muted px-2.5">
                            <span className="truncate">
                                {sourcePKField.name}
                            </span>
                        </div>
                    </div>

                    <ArrowRight className="mb-2 size-4 shrink-0 text-muted-foreground" />

                    <div className="min-w-0 flex-1">
                        <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                            <span className="truncate">{targetTable.name}</span>
                            <KeyBadge kind="foreign" />
                        </div>
                        <SelectBox
                            className="flex h-8 min-h-0 w-full"
                            popoverClassName="z-1001!"
                            options={targetFieldOptions}
                            placeholder={t(
                                'create_relationship_dialog.referenced_field_placeholder'
                            )}
                            inputPlaceholder={t(
                                'canvas.search_or_create_column'
                            )}
                            value={targetFieldId}
                            onChange={(value) => {
                                setTargetFieldId(value as string);
                            }}
                            emptyPlaceholder={t(
                                'create_relationship_dialog.no_fields_found'
                            )}
                            onSearchChange={setSearchTerm}
                            open={selectOpen}
                            onOpenChange={setSelectOpen}
                            aria-label={t('canvas.select_target_field')}
                        />
                    </div>
                </div>

                <RelationshipTypeButtons
                    types={CREATABLE_TYPES}
                    value={relationshipType}
                    onChange={setRelationshipType}
                />

                {errorMessage ? (
                    <p
                        role="alert"
                        className="rounded-md bg-danger/10 p-2 text-xs text-danger"
                    >
                        {errorMessage}
                    </p>
                ) : null}

                {targetFieldOptions.length === 0 ? (
                    <p className="rounded-md bg-warning/15 p-2 text-xs">
                        {t('canvas.no_compatible_columns')}
                    </p>
                ) : null}

                <Button
                    size="sm"
                    className="self-end"
                    disabled={!targetFieldId || targetFieldOptions.length === 0}
                    onClick={handleCreate}
                >
                    {t('create_relationship_dialog.create')}
                </Button>
            </div>
        </div>
    );
});

CreateRelationshipNode.displayName = 'CreateRelationshipNode';
