import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/button/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/dialog/dialog';
import { Input } from '@/components/input/input';
import {
    CardinalitySelect,
    ReferentialActionSelect,
} from '@/components/relationship-selects/relationship-selects';
import type { SelectBoxOption } from '@/components/select-box/select-box';
import { SelectBox } from '@/components/select-box/select-box';
import { useDiagram } from '@/hooks/use-diagram';
import { useDialog } from '@/hooks/use-dialog';
import { useFocusOn } from '@/hooks/use-focus-on';
import { useLayout } from '@/hooks/use-layout';
import { databaseTypeToLabelMap } from '@/lib/databases';
import type { DBTable } from '@/lib/domain/db-table';
import type {
    DBRelationship,
    ReferentialAction,
    RelationshipType,
} from '@/lib/domain/db-relationship';
import { determineCardinalities } from '@/lib/domain/db-relationship';
import {
    databaseSupportsForeignKeys,
    getDefaultRelationshipName,
    getRelationshipProblem,
    supportsReferentialActions,
} from '@/lib/relationships/relationship-utils';
import { generateId } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
import type { BaseDialogProps } from '../common/base-dialog-props';
import { FormRow } from '../common/form-row';
import { ObjectPair } from '../common/object-pair';

export interface CreateRelationshipDialogProps extends BaseDialogProps {
    sourceTableId?: string;
}

// The table that holds the foreign key is always picked as the related one, so
// many-to-one would only be one-to-many with the tables swapped
const CARDINALITIES: RelationshipType[] = [
    'one_to_one',
    'one_to_many',
    'many_to_many',
];

export const CreateRelationshipDialog: React.FC<
    CreateRelationshipDialogProps
> = ({ dialog, sourceTableId: preSelectedSourceTableId }) => {
    const { t } = useTranslation();
    const { closeCreateRelationshipDialog } = useDialog();
    const { tables, relationships, databaseType, getTable, addRelationship } =
        useDiagram();
    const { inspect } = useLayout();
    const { focusOnRelationship } = useFocusOn();

    const [primaryTableId, setPrimaryTableId] = useState<string>();
    const [primaryFieldId, setPrimaryFieldId] = useState<string>();
    const [relatedTableId, setRelatedTableId] = useState<string>();
    const [relatedFieldId, setRelatedFieldId] = useState<string>();
    // Undefined until the user decides, so the defaults can follow the fields
    const [customName, setCustomName] = useState<string>();
    const [customType, setCustomType] = useState<RelationshipType>();
    const [onDelete, setOnDelete] = useState<ReferentialAction | null>(null);
    const [onUpdate, setOnUpdate] = useState<ReferentialAction | null>(null);

    const selectPrimaryTable = useCallback(
        (tableId: string | undefined) => {
            const keys = tableId
                ? getTable(tableId)?.fields.filter((field) => field.primaryKey)
                : undefined;
            setPrimaryTableId(tableId);
            setPrimaryFieldId(keys?.length === 1 ? keys[0].id : undefined);
        },
        [getTable]
    );

    const selectRelatedTable = useCallback((tableId: string) => {
        setRelatedTableId(tableId);
        setRelatedFieldId(undefined);
    }, []);

    useEffect(() => {
        if (!dialog.open) {
            return;
        }

        selectPrimaryTable(preSelectedSourceTableId);
        setRelatedTableId(undefined);
        setRelatedFieldId(undefined);
        setCustomName(undefined);
        setCustomType(undefined);
        setOnDelete(null);
        setOnUpdate(null);
        // Only when the dialog opens: edits elsewhere must not reset the form
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dialog.open, preSelectedSourceTableId]);

    const tableOptions = useMemo(
        (): SelectBoxOption[] =>
            tables
                .filter((table) => !table.isView)
                .map((table) => ({
                    label: table.name,
                    value: table.id,
                    description: table.schema ? `(${table.schema})` : undefined,
                })),
        [tables]
    );

    const primaryTable = primaryTableId ? getTable(primaryTableId) : null;
    const relatedTable = relatedTableId ? getTable(relatedTableId) : null;
    const primaryField = primaryTable?.fields.find(
        ({ id }) => id === primaryFieldId
    );
    const relatedField = relatedTable?.fields.find(
        ({ id }) => id === relatedFieldId
    );

    const isRelatedFieldUnique =
        relatedField?.unique ||
        (relatedField?.primaryKey &&
            relatedTable?.fields.filter((field) => field.primaryKey).length ===
                1);
    const type =
        customType ?? (isRelatedFieldUnique ? 'one_to_one' : 'one_to_many');
    const cardinalities = determineCardinalities(type);
    const actionsEnabled = supportsReferentialActions(
        cardinalities,
        databaseType
    );

    const defaultName =
        relatedTable && relatedField
            ? getDefaultRelationshipName({
                  foreignTableName: relatedTable.name,
                  foreignFieldName: relatedField.name,
                  relationships,
              })
            : '';
    const name = customName?.trim() || defaultName;

    const isComplete =
        primaryTable && primaryField && relatedTable && relatedField;
    const problem = isComplete
        ? getRelationshipProblem({
              source: { tableId: primaryTable.id, field: primaryField },
              target: { tableId: relatedTable.id, field: relatedField },
              relationships,
              databaseType,
          })
        : null;
    const extendsCompositeKey =
        isComplete &&
        relationships.some(
            (relationship) =>
                relationship.name === name &&
                relationship.sourceTableId === primaryTable.id &&
                relationship.targetTableId === relatedTable.id
        );

    const handleCreate = async () => {
        if (!isComplete || problem) {
            return;
        }

        const relationship: DBRelationship = {
            id: generateId(),
            name,
            sourceSchema: primaryTable.schema,
            sourceTableId: primaryTable.id,
            sourceFieldId: primaryField.id,
            targetSchema: relatedTable.schema,
            targetTableId: relatedTable.id,
            targetFieldId: relatedField.id,
            ...cardinalities,
            ...(actionsEnabled ? { onDelete, onUpdate } : {}),
            createdAt: Date.now(),
        };

        closeCreateRelationshipDialog();
        await addRelationship(relationship);
        inspect({ kind: 'relationship', id: relationship.id });
        focusOnRelationship(relationship.id, primaryTable.id, relatedTable.id);
    };

    const renderEnd = (
        key: 'primary' | 'referenced',
        table: DBTable | null,
        fieldId: string | undefined,
        setTableId: (tableId: string) => void,
        setFieldId: (fieldId: string) => void
    ) => (
        <>
            <FormRow label={t(`create_relationship_dialog.${key}_table`)}>
                <SelectBox
                    options={tableOptions}
                    aria-label={t(`create_relationship_dialog.${key}_table`)}
                    placeholder={t(
                        `create_relationship_dialog.${key}_table_placeholder`
                    )}
                    value={table?.id}
                    onChange={(value) => setTableId(value as string)}
                    emptyPlaceholder={t(
                        'create_relationship_dialog.no_tables_found'
                    )}
                />
            </FormRow>
            <FormRow label={t(`create_relationship_dialog.${key}_field`)}>
                <SelectBox
                    disabled={!table?.fields.length}
                    options={(table?.fields ?? []).map((field) => ({
                        label: field.name,
                        value: field.id,
                        description: `(${field.type.name})`,
                    }))}
                    aria-label={t(`create_relationship_dialog.${key}_field`)}
                    placeholder={t(
                        `create_relationship_dialog.${key}_field_placeholder`
                    )}
                    value={fieldId}
                    onChange={(value) => setFieldId(value as string)}
                    emptyPlaceholder={t(
                        'create_relationship_dialog.no_fields_found'
                    )}
                />
            </FormRow>
        </>
    );

    const actions = [
        { key: 'on_delete', value: onDelete, onChange: setOnDelete },
        { key: 'on_update', value: onUpdate, onChange: setOnUpdate },
    ] as const;

    return (
        <Dialog
            {...dialog}
            onOpenChange={(open) => {
                if (!open) {
                    closeCreateRelationshipDialog();
                }
            }}
        >
            <DialogContent
                className="max-w-xl"
                showClose
                onInteractOutside={(e) => e.preventDefault()}
            >
                <DialogHeader>
                    <DialogTitle>
                        {t('create_relationship_dialog.title')}
                    </DialogTitle>
                    <DialogDescription>
                        {t('create_relationship_dialog.description')}
                    </DialogDescription>
                </DialogHeader>
                <ObjectPair
                    kind="relationship"
                    first={renderEnd(
                        'primary',
                        primaryTable,
                        primaryFieldId,
                        selectPrimaryTable,
                        setPrimaryFieldId
                    )}
                    second={renderEnd(
                        'referenced',
                        relatedTable,
                        relatedFieldId,
                        selectRelatedTable,
                        setRelatedFieldId
                    )}
                />
                <div className="grid grid-cols-2 gap-4">
                    <FormRow label={t('create_relationship_dialog.name')}>
                        <Input
                            className="max-sm:h-10"
                            aria-label={t('create_relationship_dialog.name')}
                            value={customName ?? defaultName}
                            placeholder={defaultName}
                            onChange={(e) => setCustomName(e.target.value)}
                        />
                    </FormRow>
                    <FormRow
                        label={t('create_relationship_dialog.cardinality')}
                    >
                        <CardinalitySelect
                            value={type}
                            onChange={setCustomType}
                            options={CARDINALITIES}
                            aria-label={t(
                                'create_relationship_dialog.cardinality'
                            )}
                        />
                    </FormRow>
                    {databaseSupportsForeignKeys(databaseType) ? (
                        actions.map(({ key, value, onChange }) => (
                            <FormRow
                                key={key}
                                label={t(`referential_actions.${key}`)}
                            >
                                <ReferentialActionSelect
                                    value={actionsEnabled ? value : null}
                                    onChange={onChange}
                                    disabled={!actionsEnabled}
                                    aria-label={t(`referential_actions.${key}`)}
                                />
                            </FormRow>
                        ))
                    ) : (
                        <p className="col-span-full text-sm text-muted-foreground">
                            {t('referential_actions.unsupported', {
                                database: databaseTypeToLabelMap[databaseType],
                            })}
                        </p>
                    )}
                </div>
                {isComplete && problem ? (
                    <p
                        role="alert"
                        className="text-sm wrap-break-word text-danger"
                    >
                        {t(`create_relationship_dialog.errors.${problem}`, {
                            primaryField: `${primaryTable.name}.${primaryField.name}`,
                            primaryType: primaryField.type.name,
                            relatedField: `${relatedTable.name}.${relatedField.name}`,
                            relatedType: relatedField.type.name,
                        })}
                    </p>
                ) : extendsCompositeKey ? (
                    <p role="status" className="text-sm text-muted-foreground">
                        {t('create_relationship_dialog.errors.name_in_use')}
                    </p>
                ) : null}
                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="outline">
                            {t('create_relationship_dialog.cancel')}
                        </Button>
                    </DialogClose>
                    <Button
                        disabled={!isComplete || !!problem}
                        type="button"
                        onClick={handleCreate}
                    >
                        {t('create_relationship_dialog.create')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
