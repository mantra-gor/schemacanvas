import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';
import {
    DraftInput,
    DraftTextarea,
} from '@/components/draft-input/draft-input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/select/select';
import { useDiagram } from '@/hooks/use-diagram';
import type { FieldAttributeRange } from '@/lib/data/data-types/data-types';
import {
    autoIncrementAlwaysOn,
    dataTypeDataToDataType,
    findDataTypeDataById,
    supportsArrayDataType,
    supportsAutoIncrementDataType,
} from '@/lib/data/data-types/data-types';
import type { DatabaseType } from '@/lib/domain/database-type';
import type { DBField } from '@/lib/domain/db-field';
import type { DBTable } from '@/lib/domain/db-table';
import { DeleteButton } from '../../parts/delete-button';
import { panelField, panelTextarea } from '../../parts/styles';
import { Flag } from '../../parts/flag';
import { Property } from '../../parts/inspector-layout';

const text = 'side_panel.tables_section.table.field_actions';

type FieldSize = Pick<
    Partial<DBField>,
    'characterMaximumLength' | 'precision' | 'scale'
>;

interface NumberPropertyProps {
    label: string;
    value: string | number | null | undefined;
    onCommit: (value: string) => void;
    range?: Partial<FieldAttributeRange>;
    placeholder?: string;
    readOnly?: boolean;
}

const NumberProperty: React.FC<NumberPropertyProps> = ({
    label,
    value,
    range,
    ...props
}) => {
    const id = useId();

    return (
        <Property label={label} htmlFor={id}>
            <DraftInput
                id={id}
                type="number"
                min={range?.min}
                max={range?.max}
                value={value?.toString() ?? ''}
                className={`${panelField} font-mono`}
                {...props}
            />
        </Property>
    );
};

export interface ColumnDetailsProps {
    table: DBTable;
    field: DBField;
    databaseType: DatabaseType;
    readonly?: boolean;
}

/** Everything about a column that does not fit into its line. */
export const ColumnDetails: React.FC<ColumnDetailsProps> = ({
    table,
    field,
    databaseType,
    readonly,
}) => {
    const id = useId();
    const { t } = useTranslation();
    const { updateField, removeField } = useDiagram();
    const update = (attributes: Partial<DBField>) =>
        updateField(table.id, field.id, attributes);

    const dataType = findDataTypeDataById(field.type.id, databaseType);
    const attributes = dataType?.fieldAttributes;
    // A size entered here takes the place of one that is part of the type
    // name, as in VARCHAR2(50 CHAR)
    const updateSize = (size: FieldSize) =>
        update({
            ...(dataType && /\(/.test(field.type.name)
                ? { type: dataTypeDataToDataType(dataType) }
                : {}),
            ...size,
        });

    const length = field.characterMaximumLength;
    const isOnlyPrimaryKey =
        field.primaryKey &&
        !table.fields.some(
            (other) => other.primaryKey && other.id !== field.id
        );
    // SERIAL and its like always count up; NULL and counting exclude each other
    const isAlwaysIncremented =
        autoIncrementAlwaysOn(field.type.name) && !field.nullable;

    return (
        <>
            <Property label={t(`${text}.default_value`)} htmlFor={id}>
                <DraftInput
                    id={id}
                    value={field.default ?? ''}
                    onCommit={(value) => update({ default: value || null })}
                    placeholder={t(`${text}.no_default`)}
                    readOnly={readonly}
                    className={`${panelField} font-mono`}
                />
            </Property>
            {attributes?.hasCharMaxLengthOption ? (
                <Property
                    label={t(`${text}.character_length`)}
                    htmlFor={`${id}-length`}
                >
                    <Select
                        value={
                            length === 'max'
                                ? 'max'
                                : length
                                  ? 'custom'
                                  : 'none'
                        }
                        onValueChange={(value) =>
                            updateSize({
                                characterMaximumLength:
                                    {
                                        max: 'max',
                                        custom: '255',
                                    }[value] ?? null,
                            })
                        }
                        disabled={readonly}
                    >
                        <SelectTrigger
                            id={`${id}-length`}
                            className={panelField}
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="none">
                                {t(`${text}.no_length`)}
                            </SelectItem>
                            <SelectItem value="max">
                                {t(`${text}.max_length`)}
                            </SelectItem>
                            <SelectItem value="custom">
                                {t(`${text}.custom_length`)}
                            </SelectItem>
                        </SelectContent>
                    </Select>
                </Property>
            ) : null}
            {attributes?.hasCharMaxLength &&
            (!attributes.hasCharMaxLengthOption ||
                (length && length !== 'max')) ? (
                <NumberProperty
                    label={
                        attributes.hasCharMaxLengthOption
                            ? t(`${text}.custom_length`)
                            : t(`${text}.character_length`)
                    }
                    range={{ min: 1, max: attributes.maxLength }}
                    value={length}
                    onCommit={(value) =>
                        updateSize({ characterMaximumLength: value || null })
                    }
                    readOnly={readonly}
                />
            ) : null}
            {attributes?.precision || attributes?.scale
                ? (['precision', 'scale'] as const).map((size) => (
                      <NumberProperty
                          key={size}
                          label={t(`${text}.${size}`)}
                          range={attributes[size]}
                          placeholder={
                              attributes[size]?.default.toString() ??
                              t(`${text}.optional`)
                          }
                          value={field[size]}
                          onCommit={(value) =>
                              updateSize({
                                  [size]: value ? parseInt(value) : undefined,
                              })
                          }
                          readOnly={readonly}
                      />
                  ))
                : null}
            <div className="flex flex-wrap gap-x-4 gap-y-2 py-0.5 max-md:gap-y-0">
                <Flag
                    label={t(`${text}.unique`)}
                    checked={field.unique}
                    onChange={(unique) => update({ unique })}
                    disabled={readonly || isOnlyPrimaryKey}
                />
                {supportsAutoIncrementDataType(field.type.name) ? (
                    <Flag
                        label={t(`${text}.auto_increment`)}
                        checked={isAlwaysIncremented || !!field.increment}
                        onChange={(increment) => update({ increment })}
                        disabled={
                            readonly || field.nullable || isAlwaysIncremented
                        }
                    />
                ) : null}
                {supportsArrayDataType(field.type.name, databaseType) ? (
                    <Flag
                        label={t(`${text}.array`)}
                        checked={!!field.isArray}
                        onChange={(isArray) => update({ isArray })}
                        disabled={readonly}
                    />
                ) : null}
            </div>
            <Property
                label={t(`${text}.comments`)}
                htmlFor={`${id}-comments`}
                stacked
            >
                <DraftTextarea
                    id={`${id}-comments`}
                    value={field.comments ?? ''}
                    onCommit={(comments) => update({ comments })}
                    placeholder={t(`${text}.no_comments`)}
                    readOnly={readonly}
                    className={panelTextarea}
                />
            </Property>
            {!readonly ? (
                <DeleteButton
                    label={t(`${text}.delete_field`)}
                    onClick={() => removeField(table.id, field.id)}
                />
            ) : null}
        </>
    );
};
