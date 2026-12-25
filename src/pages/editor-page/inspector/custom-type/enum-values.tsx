import React, { useState } from 'react';
import { arrayMove } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/input/input';
import { useDiagram } from '@/hooks/use-diagram';
import { panelField, quietField } from '../parts/styles';
import { IconButton } from '../parts/icon-button';
import { Section } from '../parts/inspector-layout';
import { NameInput } from '../parts/name-input';
import { SortableList } from '../parts/sortable-list';
import { PartRow } from './part-row';

const text = 'side_panel.custom_types_section.custom_type';

export interface EnumValuesProps {
    values: string[];
    onChange: (values: string[]) => void;
}

/** The values of an enum in their order. */
export const EnumValues: React.FC<EnumValuesProps> = ({ values, onChange }) => {
    const { t } = useTranslation();
    const { readonly } = useDiagram();
    const [draft, setDraft] = useState('');
    const newValue = draft.trim();
    const canAdd = !!newValue && !values.includes(newValue);

    return (
        <Section title={t(`${text}.enum_values`)} count={values.length}>
            {values.length > 0 ? (
                <SortableList
                    className="-mr-1.5 -ml-3"
                    label={t(`${text}.enum_values`)}
                    ids={values}
                    onMove={(from, to) => onChange(arrayMove(values, from, to))}
                >
                    {values.map((value) => (
                        <PartRow
                            key={value}
                            id={value}
                            removeLabel={t('inspector.remove', { name: value })}
                            onRemove={() =>
                                onChange(values.filter((v) => v !== value))
                            }
                        >
                            <NameInput
                                aria-label={t('inspector.value')}
                                value={value}
                                takenNames={values}
                                onCommit={(name) =>
                                    onChange(
                                        values.map((v) =>
                                            v === value ? name : v
                                        )
                                    )
                                }
                                readOnly={readonly}
                                className={`${quietField} w-0 flex-1 truncate`}
                            />
                        </PartRow>
                    ))}
                </SortableList>
            ) : (
                <p className="text-xs text-muted-foreground">
                    {t(`${text}.no_values`)}
                </p>
            )}
            {readonly ? null : (
                <form
                    className="flex items-center gap-1"
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (canAdd) {
                            onChange([...values, newValue]);
                            setDraft('');
                        }
                    }}
                >
                    <Input
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        aria-label={t('inspector.add_value')}
                        placeholder={t('inspector.add_value')}
                        className={panelField}
                    />
                    <IconButton
                        type="submit"
                        icon={Plus}
                        label={t('inspector.add_value')}
                        disabled={!canAdd}
                    />
                </form>
            )}
        </Section>
    );
};
