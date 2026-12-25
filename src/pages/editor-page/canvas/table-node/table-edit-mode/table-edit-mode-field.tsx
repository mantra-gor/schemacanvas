import React, { useEffect } from 'react';
import { KeyRound, MessageSquareText, Trash2 } from 'lucide-react';
import { Input } from '@/components/input/input';
import type { DBField, DBTable } from '@/lib/domain';
import { useUpdateTableField } from '@/hooks/use-update-table-field';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';
import { useTranslation } from 'react-i18next';
import { SelectBox } from '@/components/select-box/select-box';
import { cn } from '@/lib/utils';
import { TableFieldToggle } from './table-field-toggle';
import { requiresNotNull } from '@/lib/data/data-types/data-types';

export interface TableEditModeFieldProps {
    table: DBTable;
    field: DBField;
    focused?: boolean;
}

export const TableEditModeField: React.FC<TableEditModeFieldProps> = React.memo(
    ({ table, field, focused = false }) => {
        const { t } = useTranslation();
        const [showHighlight, setShowHighlight] = React.useState(false);

        const {
            dataFieldOptions,
            createTypeOption,
            fieldTypeText,
            handleDataTypeChange,
            handlePrimaryKeyToggle,
            handleNullableToggle,
            handleNameChange,
            generateFieldSuffix,
            fieldName,
            nullable,
            primaryKey,
            removeField,
        } = useUpdateTableField(table, field);

        const inputRef = React.useRef<HTMLInputElement>(null);

        const typeRequiresNotNull = requiresNotNull(field.type.name);

        // Animate the highlight after mount if focused
        useEffect(() => {
            if (focused) {
                const timer = setTimeout(() => {
                    setShowHighlight(true);
                    inputRef.current?.select();

                    setTimeout(() => {
                        setShowHighlight(false);
                    }, 2000);
                }, 200); // Small delay for the animation to be noticeable

                return () => clearTimeout(timer);
            } else {
                setShowHighlight(false);
            }
        }, [focused]);

        return (
            <div
                className={cn(
                    'flex flex-1 flex-row justify-between gap-2 p-1 transition-colors duration-1000 ease-out',
                    {
                        'bg-selected': showHighlight,
                    }
                )}
            >
                <div className="flex flex-1 items-center justify-start gap-1 overflow-hidden">
                    <span className="relative min-w-0 flex-1">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Input
                                    ref={inputRef}
                                    className="h-8 truncate! px-2.5 text-[13px]"
                                    type="text"
                                    placeholder={t(
                                        'side_panel.tables_section.table.field_name'
                                    )}
                                    aria-label={t(
                                        'side_panel.tables_section.table.field_name'
                                    )}
                                    value={fieldName}
                                    onChange={(e) =>
                                        handleNameChange(e.target.value)
                                    }
                                    autoFocus={focused}
                                />
                            </TooltipTrigger>
                            <TooltipContent>{fieldName}</TooltipContent>
                        </Tooltip>
                        {field.comments ? (
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <span className="absolute top-1/2 right-2 -translate-y-1/2 bg-background text-muted-foreground">
                                        <MessageSquareText className="size-3.5" />
                                    </span>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <div className="opacity-70">
                                        {t(
                                            'side_panel.tables_section.table.comment'
                                        )}
                                    </div>
                                    <div>{field.comments}</div>
                                </TooltipContent>
                            </Tooltip>
                        ) : null}
                    </span>
                    <Tooltip>
                        <TooltipTrigger
                            className="flex h-8 min-w-0 flex-1"
                            asChild
                        >
                            <span>
                                <SelectBox
                                    className="flex h-8 min-h-8 w-full bg-background font-mono text-xs"
                                    aria-label={t(
                                        'side_panel.tables_section.table.field_type'
                                    )}
                                    popoverClassName="min-w-[200px]"
                                    options={dataFieldOptions}
                                    placeholder={t(
                                        'side_panel.tables_section.table.field_type'
                                    )}
                                    value={field.type.id}
                                    valueLabel={fieldTypeText}
                                    createOption={createTypeOption}
                                    optionSuffix={(option) =>
                                        generateFieldSuffix(option.value)
                                    }
                                    onChange={handleDataTypeChange}
                                    emptyPlaceholder={t(
                                        'side_panel.tables_section.table.no_types_found'
                                    )}
                                    commandOnClick={(e) => e.stopPropagation()}
                                    commandOnMouseDown={(e) =>
                                        e.stopPropagation()
                                    }
                                />
                            </span>
                        </TooltipTrigger>
                        <TooltipContent>{fieldTypeText}</TooltipContent>
                    </Tooltip>
                </div>
                <div className="flex shrink-0 items-center justify-end gap-1">
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <span>
                                <TableFieldToggle
                                    aria-label={t(
                                        'side_panel.tables_section.table.nullable'
                                    )}
                                    pressed={nullable}
                                    onPressedChange={handleNullableToggle}
                                    disabled={typeRequiresNotNull || primaryKey}
                                >
                                    N
                                </TableFieldToggle>
                            </span>
                        </TooltipTrigger>
                        <TooltipContent>
                            {nullable
                                ? t('side_panel.tables_section.table.null')
                                : t('side_panel.tables_section.table.not_null')}
                        </TooltipContent>
                    </Tooltip>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <span>
                                <TableFieldToggle
                                    aria-label={t(
                                        'side_panel.tables_section.table.primary_key'
                                    )}
                                    pressed={primaryKey}
                                    onPressedChange={handlePrimaryKeyToggle}
                                >
                                    <KeyRound />
                                </TableFieldToggle>
                            </span>
                        </TooltipTrigger>
                        <TooltipContent>
                            {t('side_panel.tables_section.table.primary_key')}
                        </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                        <TooltipTrigger asChild>
                            <span>
                                <TableFieldToggle
                                    aria-label={t(
                                        'side_panel.tables_section.table.field_actions.delete_field'
                                    )}
                                    className="hover:bg-danger/10 hover:text-danger"
                                    pressed={false}
                                    onPressedChange={removeField}
                                >
                                    <Trash2 />
                                </TableFieldToggle>
                            </span>
                        </TooltipTrigger>
                        <TooltipContent>
                            {t(
                                'side_panel.tables_section.table.field_actions.delete_field'
                            )}
                        </TooltipContent>
                    </Tooltip>
                </div>
            </div>
        );
    }
);

TableEditModeField.displayName = 'TableEditModeField';
