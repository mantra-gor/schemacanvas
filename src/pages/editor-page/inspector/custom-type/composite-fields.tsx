import React, { useMemo, useState } from 'react';
import { arrayMove } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/input/input';
import { SelectBox } from '@/components/select-box/select-box';
import { useDiagram } from '@/hooks/use-diagram';
import { sortedDataTypeMap } from '@/lib/data/data-types/data-types';
import type {
    DBCustomType,
    DBCustomTypeField,
} from '@/lib/domain/db-custom-type';
import { panelField, quietField } from '../parts/styles';
import { IconButton } from '../parts/icon-button';
import { Section } from '../parts/inspector-layout';
import { NameInput } from '../parts/name-input';
import { SortableList } from '../parts/sortable-list';
import { PartRow } from './part-row';

const text = 'side_panel.custom_types_section.custom_type';

export interface CompositeFieldsProps {
    customType: DBCustomType;
    onChange: (fields: DBCustomTypeField[]) => void;
}

/** The fields of a composite type in their order. */
export const CompositeFields: React.FC<CompositeFieldsProps> = ({
    customType,
    onChange,
}) => {
    const { t } = useTranslation();
    const { databaseType, customTypes, readonly } = useDiagram();
    const [draft, setDraft] = useState('');
    const [newType, setNewType] = useState('');
    const fields = customType.fields ?? [];
    const names = fields.map(({ field }) => field);
    const newName = draft.trim();
    const canAdd = !!newName && !names.includes(newName) && !!newType;

    const typeOptions = useMemo(
        () => [
            ...sortedDataTypeMap[databaseType].map(({ name }) => ({
                value: name,
                label: name,
                group: t('inspector.standard_types'),
            })),
            // A type cannot be a part of itself
            ...customTypes
                .filter(({ id }) => id !== customType.id)
                .map(({ name }) => ({
                    value: name,
                    label: name,
                    group: t('side_panel.custom_types_section.custom_types'),
                })),
        ],
        [databaseType, customTypes, customType.id, t]
    );
    const typeBox = {
        'aria-label': t('side_panel.tables_section.table.field_type'),
        popoverClassName: 'w-64 font-mono',
        options: typeOptions,
        emptyPlaceholder: t('side_panel.tables_section.table.no_types_found'),
        modal: false,
    };
    const change = (name: string, attributes: Partial<DBCustomTypeField>) =>
        onChange(
            fields.map((field) =>
                field.field === name ? { ...field, ...attributes } : field
            )
        );

    return (
        <Section title={t(`${text}.composite_fields`)} count={fields.length}>
            {fields.length > 0 ? (
                <SortableList
                    className="-mr-1.5 -ml-3"
                    label={t(`${text}.composite_fields`)}
                    ids={names}
                    onMove={(from, to) => onChange(arrayMove(fields, from, to))}
                >
                    {fields.map(({ field: name, type }) => (
                        <PartRow
                            key={name}
                            id={name}
                            removeLabel={t('inspector.remove', { name })}
                            onRemove={() =>
                                onChange(
                                    fields.filter(({ field }) => field !== name)
                                )
                            }
                        >
                            <NameInput
                                aria-label={t(`${text}.field_name_placeholder`)}
                                value={name}
                                takenNames={names}
                                onCommit={(field) => change(name, { field })}
                                readOnly={readonly}
                                className={`${quietField} w-0 flex-1 truncate font-medium`}
                            />
                            <span title={type} className="max-w-1/2 shrink-0">
                                <SelectBox
                                    {...typeBox}
                                    className={`${quietField} min-h-0 py-0 font-mono text-[13px] md:text-xs [&>svg]:hidden`}
                                    value={type}
                                    valueLabel={type}
                                    onChange={(type) =>
                                        change(name, { type: String(type) })
                                    }
                                    readonly={readonly}
                                />
                            </span>
                        </PartRow>
                    ))}
                </SortableList>
            ) : (
                <p className="text-xs text-muted-foreground">
                    {t(`${text}.no_fields`)}
                </p>
            )}
            {readonly ? null : (
                <form
                    className="flex items-center gap-1"
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (canAdd) {
                            onChange([
                                ...fields,
                                { field: newName, type: newType },
                            ]);
                            setDraft('');
                        }
                    }}
                >
                    <Input
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        aria-label={t(`${text}.add_field`)}
                        placeholder={t(`${text}.field_name_placeholder`)}
                        className={`${panelField} w-0 flex-1`}
                    />
                    <SelectBox
                        {...typeBox}
                        className={`${panelField} min-h-8 w-32 py-0`}
                        value={newType}
                        onChange={(type) => setNewType(String(type))}
                        placeholder={t(`${text}.field_type_placeholder`)}
                    />
                    <IconButton
                        type="submit"
                        icon={Plus}
                        label={t(`${text}.add_field`)}
                        disabled={!canAdd}
                    />
                </form>
            )}
        </Section>
    );
};
