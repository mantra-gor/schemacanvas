import React, { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DraftTextarea } from '@/components/draft-input/draft-input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/select/select';
import { SelectBox } from '@/components/select-box/select-box';
import { useDiagram } from '@/hooks/use-diagram';
import type { DBIndex, IndexType } from '@/lib/domain/db-index';
import {
    canFieldsUseGinIndex,
    databaseIndexTypes,
    INDEX_TYPE_CONFIGS,
} from '@/lib/domain/db-index';
import type { DBTable } from '@/lib/domain/db-table';
import { DeleteButton } from '../../parts/delete-button';
import { panelField, panelTextarea } from '../../parts/styles';
import { Flag } from '../../parts/flag';
import { Property } from '../../parts/inspector-layout';
import { NameInput } from '../../parts/name-input';

const text = 'side_panel.tables_section.table';

export interface IndexDetailsProps {
    table: DBTable;
    index: DBIndex;
    /** It was just added: the list of columns opens. */
    isNew: boolean;
}

/** Everything about an index that is not a primary key. */
export const IndexDetails: React.FC<IndexDetailsProps> = ({
    table,
    index,
    isNew,
}) => {
    const id = useId();
    const { t } = useTranslation();
    const { databaseType, readonly, updateIndex, removeIndex } = useDiagram();
    const [isChoosingColumns, setIsChoosingColumns] = useState(isNew);
    const update = (attributes: Partial<DBIndex>) =>
        updateIndex(table.id, index.id, attributes);

    const columnOptions = useMemo(
        () => table.fields.map(({ id, name }) => ({ value: id, label: name })),
        [table.fields]
    );
    const canUseGin = (fieldIds: string[]) =>
        canFieldsUseGinIndex(
            table.fields.filter((field) => fieldIds.includes(field.id))
        );

    const type = index.type || 'btree';
    const types = databaseIndexTypes[databaseType] ?? [];
    const typeOptions = INDEX_TYPE_CONFIGS.filter(({ value }) =>
        types.includes(value)
    ).map((option) => ({
        ...option,
        isDisabled: option.value === 'gin' && !canUseGin(index.fieldIds),
    }));
    if (types.length > 0 && !types.includes(type)) {
        // An imported index can have a type that is not offered here
        typeOptions.push({
            value: type,
            label: type.toUpperCase(),
            isDisabled: false,
        });
    }
    const typeHint = typeOptions.find(
        ({ isDisabled }) => isDisabled
    )?.disabledTooltip;

    const changeColumns = (fieldIds: string[]) =>
        update({
            // A hash index has a single column: the one chosen last
            fieldIds: index.type === 'hash' ? fieldIds.slice(-1) : fieldIds,
            ...(index.type === 'gin' && !canUseGin(fieldIds)
                ? { type: 'btree' }
                : {}),
        });

    const changeType = (type: IndexType) =>
        update({
            type,
            ...(type === 'hash'
                ? { fieldIds: index.fieldIds.slice(0, 1) }
                : {}),
        });

    return (
        <>
            <Property
                label={t(`${text}.fields`)}
                htmlFor={`${id}-columns`}
                stacked
            >
                <SelectBox
                    id={`${id}-columns`}
                    aria-label={t(`${text}.fields`)}
                    className={`${panelField} min-h-8 py-0`}
                    multiple
                    keepOrder
                    oneLine
                    options={columnOptions}
                    value={index.fieldIds}
                    onChange={(value) =>
                        changeColumns(Array.isArray(value) ? value : [value])
                    }
                    open={isChoosingColumns}
                    onOpenChange={setIsChoosingColumns}
                    placeholder={t(`${text}.index_select_fields`)}
                    emptyPlaceholder={t(`${text}.no_fields_found`)}
                    readonly={readonly}
                    modal={false}
                />
            </Property>
            <Property
                label={t(`${text}.index_actions.name`)}
                htmlFor={`${id}-name`}
            >
                <NameInput
                    id={`${id}-name`}
                    value={index.name}
                    onCommit={(name) => update({ name })}
                    readOnly={readonly}
                    className={panelField}
                />
            </Property>
            {typeOptions.length > 0 ? (
                <Property
                    label={t(`${text}.index_actions.index_type`)}
                    htmlFor={`${id}-type`}
                >
                    <Select
                        value={type}
                        onValueChange={(value) =>
                            changeType(value as IndexType)
                        }
                        disabled={readonly}
                    >
                        <SelectTrigger id={`${id}-type`} className={panelField}>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {typeOptions.map((option) => (
                                <SelectItem
                                    key={option.value}
                                    value={option.value}
                                    disabled={option.isDisabled}
                                >
                                    {option.label}
                                </SelectItem>
                            ))}
                            {typeHint ? (
                                <p className="max-w-60 px-2 py-1.5 text-xs text-muted-foreground">
                                    {typeHint}
                                </p>
                            ) : null}
                        </SelectContent>
                    </Select>
                </Property>
            ) : null}
            <Flag
                label={t(`${text}.index_actions.unique`)}
                checked={index.unique}
                onChange={(unique) => update({ unique })}
                disabled={readonly}
            />
            <Property
                label={t(`${text}.comments`)}
                htmlFor={`${id}-comments`}
                stacked
            >
                <DraftTextarea
                    id={`${id}-comments`}
                    value={index.comments ?? ''}
                    onCommit={(comments) =>
                        update({ comments: comments || null })
                    }
                    placeholder={t(`${text}.no_comments`)}
                    readOnly={readonly}
                    className={panelTextarea}
                />
            </Property>
            {!readonly ? (
                <DeleteButton
                    label={t(`${text}.index_actions.delete_index`)}
                    onClick={() => removeIndex(table.id, index.id)}
                />
            ) : null}
        </>
    );
};
