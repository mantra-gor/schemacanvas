import { useCallback, useMemo, useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useDiagram } from './use-diagram';
import { useDebounce } from './use-debounce-v2';
import type { DatabaseType, DBField, DBTable } from '@/lib/domain';
import type {
    SelectBoxOption,
    SelectBoxProps,
} from '@/components/select-box/select-box';
import {
    dataTypeDataToDataType,
    sortedDataTypeMap,
    supportsArrayDataType,
    supportsAutoIncrementDataType,
    autoIncrementAlwaysOn,
    requiresNotNull,
} from '@/lib/data/data-types/data-types';
import { readTypedType } from '@/lib/data/data-types/resolve-type-text';
import { generateDBFieldSuffix, getFieldTypeText } from '@/lib/domain/db-field';
import type { DataTypeData } from '@/lib/data/data-types/data-types';

const generateFieldRegexPatterns = (
    dataType: DataTypeData,
    databaseType: DatabaseType
): {
    regex?: string;
    extractRegex?: RegExp;
} => {
    const typeName = dataType.name;
    const supportsArrays = supportsArrayDataType(dataType.id, databaseType);
    const arrayPattern = supportsArrays ? '(\\[\\])?' : '';

    if (!dataType.fieldAttributes) {
        // For types without field attributes, support plain type + optional array notation
        return {
            regex: `^${typeName}${arrayPattern}$`,
            extractRegex: new RegExp(`^${typeName}${arrayPattern}$`),
        };
    }

    const fieldAttributes = dataType.fieldAttributes;

    if (fieldAttributes.hasCharMaxLength) {
        if (fieldAttributes.hasCharMaxLengthOption) {
            return {
                regex: `^${typeName}\\((\\d+|[mM][aA][xX])\\)${arrayPattern}$`,
                extractRegex: supportsArrays
                    ? /\((\d+|max)\)(\[\])?/i
                    : /\((\d+|max)\)/i,
            };
        }
        return {
            regex: `^${typeName}\\(\\d+\\)${arrayPattern}$`,
            extractRegex: supportsArrays ? /\((\d+)\)(\[\])?/ : /\((\d+)\)/,
        };
    }

    if (fieldAttributes.precision && fieldAttributes.scale) {
        return {
            regex: `^${typeName}\\s*\\(\\s*\\d+\\s*(?:,\\s*\\d+\\s*)?\\)${arrayPattern}$`,
            extractRegex: new RegExp(
                `${typeName}\\s*\\(\\s*(\\d+)\\s*(?:,\\s*(\\d+)\\s*)?\\)${arrayPattern}`
            ),
        };
    }

    if (fieldAttributes.precision) {
        return {
            regex: `^${typeName}\\s*\\(\\s*\\d+\\s*\\)${arrayPattern}$`,
            extractRegex: supportsArrays ? /\((\d+)\)(\[\])?/ : /\((\d+)\)/,
        };
    }

    return { regex: undefined, extractRegex: undefined };
};

const standardTypeOptions = new Map<DatabaseType, SelectBoxOption[]>();

/** Made once, not for each of the hundreds of columns that can be shown */
const getStandardTypeOptions = (
    databaseType: DatabaseType
): SelectBoxOption[] => {
    let options = standardTypeOptions.get(databaseType);
    if (!options) {
        options = sortedDataTypeMap[databaseType].map((type) => ({
            label: type.name,
            value: type.id,
            ...generateFieldRegexPatterns(type, databaseType),
        }));
        standardTypeOptions.set(databaseType, options);
    }
    return options;
};

const withoutSizes: Partial<DBField> = {
    characterMaximumLength: undefined,
    precision: undefined,
    scale: undefined,
    isArray: undefined,
};

export const useUpdateTableField = (
    table: DBTable,
    field: DBField,
    customUpdateField?: (attrs: Partial<DBField>) => void
) => {
    const {
        databaseType,
        customTypes,
        updateField: updateDiagramField,
        removeField: removeDiagramField,
    } = useDiagram();
    const { t } = useTranslation();
    const standardTypesGroup = customTypes?.length
        ? t('inspector.standard_types')
        : undefined;

    // Local state for responsive UI
    const [localFieldName, setLocalFieldName] = useState(field.name);
    const [localNullable, setLocalNullable] = useState(field.nullable);
    const [localPrimaryKey, setLocalPrimaryKey] = useState(field.primaryKey);

    const submittedFieldNameRef = useRef<string | null>(null);

    useEffect(() => {
        // The user may have typed on since this name was submitted, so only
        // changes from elsewhere (undo, DBML, canvas) replace the local text
        if (submittedFieldNameRef.current === field.name) {
            submittedFieldNameRef.current = null;
            return;
        }
        setLocalFieldName(field.name);
    }, [field.name]);

    // Update local state when field properties change externally
    useEffect(() => {
        setLocalNullable(field.nullable);
        setLocalPrimaryKey(field.primaryKey);
    }, [field.nullable, field.primaryKey]);

    // Auto-correct: Primary key fields must be NOT NULL
    // This fixes any existing data where PK columns were incorrectly set as nullable
    useEffect(() => {
        if (field.primaryKey && field.nullable) {
            // Not a step of its own: undoing back to this state would correct it
            // again and trap the user there
            updateDiagramField(
                table.id,
                field.id,
                { nullable: false },
                { updateHistory: false }
            );
        }
    }, [
        field.primaryKey,
        field.nullable,
        table.id,
        field.id,
        updateDiagramField,
    ]);

    // Use custom updateField if provided, otherwise the one of the diagram
    const updateField = useMemo(
        () =>
            customUpdateField
                ? (
                      _tableId: string,
                      _fieldId: string,
                      attrs: Partial<DBField>
                  ) => customUpdateField(attrs)
                : updateDiagramField,
        [customUpdateField, updateDiagramField]
    );

    // Calculate primary key fields for validation
    const primaryKeyFields = useMemo(() => {
        return table.fields.filter((f) => f.primaryKey);
    }, [table.fields]);

    const primaryKeyCount = useMemo(
        () => primaryKeyFields.length,
        [primaryKeyFields.length]
    );

    // Generate data type options for select box
    const dataFieldOptions = useMemo(() => {
        const standardTypes = getStandardTypeOptions(databaseType);
        if (!standardTypesGroup) {
            return standardTypes;
        }

        return [
            ...standardTypes.map((option) => ({
                ...option,
                group: standardTypesGroup,
            })),
            ...customTypes.map((type) => ({
                label: type.name,
                value: type.name,
                description:
                    type.kind === 'enum' ? type.values?.join(' | ') : undefined,
                group: t('side_panel.custom_types_section.custom_types'),
            })),
        ];
    }, [databaseType, customTypes, standardTypesGroup, t]);

    const fieldTypeText = useMemo(
        () => getFieldTypeText(field, databaseType),
        [field, databaseType]
    );

    // The list has the plain types; `int unsigned` or `datetime(3)` is typed in
    const createTypeOption = useCallback<
        NonNullable<SelectBoxProps['createOption']>
    >(
        (search) => {
            const typed = readTypedType(search, databaseType);
            return (
                typed && {
                    value: search,
                    label: getFieldTypeText(
                        { ...field, ...withoutSizes, ...typed },
                        databaseType
                    ),
                    group: standardTypesGroup,
                }
            );
        },
        [databaseType, standardTypesGroup, field]
    );

    /** Changes the type, and keeps what still applies to the new one */
    const updateType = useCallback(
        (attrs: Pick<DBField, 'type'> & Partial<DBField>) => {
            const { type } = attrs;
            const keepsIncrement =
                field.increment && supportsAutoIncrementDataType(type.name);
            updateField(table.id, field.id, {
                ...withoutSizes,
                ...attrs,
                ...(requiresNotNull(type.name) ? { nullable: false } : {}),
                increment:
                    autoIncrementAlwaysOn(type.name) || keepsIncrement
                        ? true
                        : undefined,
                default: type.id === field.type.id ? field.default : undefined,
            });
        },
        [
            updateField,
            table.id,
            field.id,
            field.type.id,
            field.increment,
            field.default,
        ]
    );

    // Handle data type change
    const handleDataTypeChange = useCallback<
        NonNullable<SelectBoxProps['onChange']>
    >(
        (value, regexMatches) => {
            const isListed =
                sortedDataTypeMap[databaseType].some((v) => v.id === value) ||
                customTypes?.some((type) => type.name === value);
            const typed = isListed
                ? undefined
                : readTypedType(value as string, databaseType);
            if (typed) {
                updateType({ ...typed, isArray: typed.isArray || undefined });
                return;
            }

            const dataType = sortedDataTypeMap[databaseType].find(
                (v) => v.id === value
            ) ?? {
                id: value as string,
                name: value as string,
            };

            let characterMaximumLength: string | undefined = undefined;
            let precision: number | undefined = undefined;
            let scale: number | undefined = undefined;
            let isArray: boolean | undefined = undefined;

            if (regexMatches?.length) {
                // Check if the last captured group is the array indicator []
                const lastMatch = regexMatches[regexMatches.length - 1];
                const hasArrayIndicator = lastMatch === '[]';

                if (dataType?.fieldAttributes?.hasCharMaxLength) {
                    characterMaximumLength = regexMatches[1]?.toLowerCase();
                } else if (
                    dataType?.fieldAttributes?.precision &&
                    dataType?.fieldAttributes?.scale
                ) {
                    precision = parseInt(regexMatches[1]);
                    scale = regexMatches[2]
                        ? parseInt(regexMatches[2])
                        : undefined;
                } else if (dataType?.fieldAttributes?.precision) {
                    precision = parseInt(regexMatches[1]);
                }

                // Set isArray if the array indicator was found and the type supports arrays
                if (hasArrayIndicator) {
                    const typeId = value as string;
                    if (supportsArrayDataType(typeId, databaseType)) {
                        isArray = true;
                    }
                } else {
                    // Explicitly set to false/undefined if no array indicator
                    isArray = undefined;
                }
            } else {
                if (
                    dataType?.fieldAttributes?.hasCharMaxLength &&
                    field.characterMaximumLength
                ) {
                    characterMaximumLength = field.characterMaximumLength;
                }

                if (dataType?.fieldAttributes?.precision && field.precision) {
                    precision = field.precision;
                }

                if (dataType?.fieldAttributes?.scale && field.scale) {
                    scale = field.scale;
                }
            }

            updateType({
                characterMaximumLength,
                precision,
                scale,
                isArray,
                type: dataTypeDataToDataType(dataType),
            });
        },
        [
            updateType,
            databaseType,
            customTypes,
            field.characterMaximumLength,
            field.precision,
            field.scale,
        ]
    );

    // Debounced update for field name
    const debouncedNameUpdate = useDebounce(
        useCallback(
            (value: string) => {
                const name = value.trim();
                if (name && name !== field.name) {
                    submittedFieldNameRef.current = name;
                    updateField(table.id, field.id, { name });
                }
            },
            [updateField, table.id, field.id, field.name]
        ),
        300 // 300ms debounce for text input
    );

    // Debounced update for nullable toggle
    const debouncedNullableUpdate = useDebounce(
        useCallback(
            (value: boolean) => {
                const updates: Partial<DBField> = { nullable: value };

                // If setting to nullable, clear increment (auto-increment requires NOT NULL)
                if (value && field.increment) {
                    updates.increment = undefined;
                }

                updateField(table.id, field.id, updates);
            },
            [updateField, table.id, field.id, field.increment]
        ),
        100 // 100ms debounce for toggle
    );

    // Debounced update for primary key toggle
    const debouncedPrimaryKeyUpdate = useDebounce(
        useCallback(
            (value: boolean) => {
                const otherKeys = table.fields.filter(
                    (f) => f.primaryKey && f.id !== field.id
                );
                // A column that is the whole key is unique. In a key of
                // several columns each one of them may repeat.
                updateField(table.id, field.id, {
                    primaryKey: value,
                    // Primary keys must be NOT NULL
                    ...(value ? { nullable: false } : {}),
                    ...(otherKeys.length === 0 ? { unique: value } : {}),
                });
                if (otherKeys.length === 1) {
                    updateDiagramField(table.id, otherKeys[0].id, {
                        unique: !value,
                    });
                }
            },
            [updateField, updateDiagramField, table.id, table.fields, field.id]
        ),
        100 // 100ms debounce for toggle
    );

    // Handle primary key toggle with optimistic update
    const handlePrimaryKeyToggle = useCallback(
        (value: boolean) => {
            setLocalPrimaryKey(value);
            // Primary keys must be NOT NULL - update local state immediately for responsive UI
            if (value) {
                setLocalNullable(false);
            }
            debouncedPrimaryKeyUpdate(value);
        },
        [debouncedPrimaryKeyUpdate]
    );

    // Handle nullable toggle with optimistic update
    const handleNullableToggle = useCallback(
        (value: boolean) => {
            setLocalNullable(value);
            debouncedNullableUpdate(value);
        },
        [debouncedNullableUpdate]
    );

    // Handle name change with optimistic update
    const handleNameChange = useCallback(
        (value: string) => {
            setLocalFieldName(value);
            debouncedNameUpdate(value);
        },
        [debouncedNameUpdate]
    );

    // A column cannot be nameless: leaving the input empty restores its name
    const handleNameBlur = useCallback(() => {
        setLocalFieldName((current) => current.trim() || field.name);
    }, [field.name]);

    // Utility function to generate field suffix for display
    const generateFieldSuffix = useCallback(
        (typeId?: string) => {
            return generateDBFieldSuffix(
                {
                    ...field,
                    isArray: field.isArray && typeId === field.type.id,
                },
                {
                    databaseType,
                    forceExtended: true,
                    typeId,
                }
            );
        },
        [field, databaseType]
    );

    const removeField = useCallback(() => {
        removeDiagramField(table.id, field.id);
    }, [removeDiagramField, table.id, field.id]);

    return {
        dataFieldOptions,
        createTypeOption,
        fieldTypeText,
        handleDataTypeChange,
        handlePrimaryKeyToggle,
        handleNullableToggle,
        handleNameChange,
        handleNameBlur,
        generateFieldSuffix,
        primaryKeyCount,
        fieldName: localFieldName,
        nullable: localNullable,
        primaryKey: localPrimaryKey,
        removeField,
    };
};
