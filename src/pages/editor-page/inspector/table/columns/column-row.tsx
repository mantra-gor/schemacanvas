import React, { useEffect, useRef } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { ChevronDown, KeyRound, MessageSquareText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DragHandle } from '@/components/drag-handle/drag-handle';
import { Input } from '@/components/input/input';
import { SelectBox } from '@/components/select-box/select-box';
import { focusRing } from '@/components/styles';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';
import { useDiagram } from '@/hooks/use-diagram';
import { useLayout } from '@/hooks/use-layout';
import { useUpdateTableField } from '@/hooks/use-update-table-field';
import { requiresNotNull } from '@/lib/data/data-types/data-types';
import type { DBField } from '@/lib/domain/db-field';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import type { DBTable } from '@/lib/domain/db-table';
import { cn } from '@/lib/utils';
import { getForeignKeySide } from '../../foreign-keys';
import { ExpandableRow } from '../../parts/expandable-row';
import { quietField } from '../../parts/styles';
import { IconButton } from '../../parts/icon-button';
import { KeyBadge } from '../../parts/key-badge';
import { ColumnDetails } from './column-details';
import { ColumnToggle } from './column-toggle';

export interface ColumnRowProps {
    table: DBTable;
    field: DBField;
    /** The relationship in which this column is the foreign key. */
    foreignKey?: DBRelationship;
    isOpen: boolean;
    /** Opens this column, or closes the one that is open. */
    onOpen: (id: string | undefined) => void;
    /** It was just added: its name is selected, ready to be typed over. */
    isNew: boolean;
    /** Enter in the name: on to the next column. */
    onEnter: (name: HTMLInputElement) => void;
}

const ForeignKeyLink: React.FC<{ relationship: DBRelationship }> = ({
    relationship,
}) => {
    const { t } = useTranslation();
    const { getTable, getField } = useDiagram();
    const { inspect } = useLayout();
    const other =
        getForeignKeySide(relationship) === 'source' ? 'target' : 'source';
    const tableId = relationship[`${other}TableId`];
    const label = t('inspector.foreign_key', {
        column: `${getTable(tableId)?.name}.${getField(tableId, relationship[`${other}FieldId`])?.name}`,
    });

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <button
                    type="button"
                    aria-label={label}
                    className={cn('flex h-full items-center px-0.5', focusRing)}
                    onClick={() =>
                        inspect({ kind: 'relationship', id: relationship.id })
                    }
                >
                    <KeyBadge kind="foreign" />
                </button>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
};

const ColumnRowContent: React.FC<ColumnRowProps> = ({
    table,
    field,
    foreignKey,
    isOpen,
    onOpen,
    isNew,
    onEnter,
}) => {
    const { t } = useTranslation();
    const { databaseType, readonly } = useDiagram();
    const nameRef = useRef<HTMLInputElement>(null);
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: field.id, disabled: readonly });
    const {
        dataFieldOptions,
        createTypeOption,
        fieldTypeText,
        handleDataTypeChange,
        handlePrimaryKeyToggle,
        handleNullableToggle,
        handleNameChange,
        handleNameBlur,
        generateFieldSuffix,
        fieldName,
        nullable,
        primaryKey,
    } = useUpdateTableField(table, field);

    useEffect(() => {
        if (isNew) {
            nameRef.current?.focus();
            nameRef.current?.select();
        }
    }, [isNew]);

    return (
        <ExpandableRow
            ref={setNodeRef}
            style={{
                transform: transform
                    ? `translateY(${transform.y}px)`
                    : undefined,
                transition,
            }}
            className={cn(
                isDragging && 'relative z-10 border-border bg-card shadow-lg'
            )}
            isOpen={isOpen}
            details={
                <ColumnDetails
                    table={table}
                    field={field}
                    databaseType={databaseType}
                    readonly={readonly}
                />
            }
        >
            <div className="flex h-9 items-center pr-1 max-md:h-11">
                <div className="flex h-full w-4 shrink-0 items-center max-md:w-7">
                    {!readonly ? (
                        <DragHandle
                            attributes={attributes}
                            listeners={listeners}
                            className="size-full opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 max-md:opacity-100"
                        />
                    ) : null}
                </div>
                <Input
                    ref={nameRef}
                    type="text"
                    title={fieldName}
                    aria-label={t('side_panel.tables_section.table.field_name')}
                    placeholder={t(
                        'side_panel.tables_section.table.field_name'
                    )}
                    value={fieldName}
                    onChange={(e) => handleNameChange(e.target.value)}
                    onBlur={handleNameBlur}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                            onEnter(e.currentTarget);
                        }
                    }}
                    readOnly={readonly}
                    className={cn(
                        quietField,
                        'w-0 flex-1 truncate font-medium md:h-7'
                    )}
                />
                {foreignKey ? (
                    <ForeignKeyLink relationship={foreignKey} />
                ) : null}
                {field.unique && !primaryKey ? (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <span className="px-0.5">
                                <KeyBadge kind="unique" />
                            </span>
                        </TooltipTrigger>
                        <TooltipContent>
                            {t(
                                'side_panel.tables_section.table.field_actions.unique'
                            )}
                        </TooltipContent>
                    </Tooltip>
                ) : null}
                {field.comments ? (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <button
                                type="button"
                                aria-label={t(
                                    'side_panel.tables_section.table.comments'
                                )}
                                className={cn(
                                    'flex h-full shrink-0 items-center px-0.5 text-muted-foreground hover:text-foreground',
                                    focusRing
                                )}
                                onClick={() => onOpen(field.id)}
                            >
                                <MessageSquareText className="size-3.5" />
                            </button>
                        </TooltipTrigger>
                        <TooltipContent className="wrap-break-word whitespace-pre-wrap">
                            {field.comments}
                        </TooltipContent>
                    </Tooltip>
                ) : null}
                <span
                    title={fieldTypeText}
                    className="max-w-[38%] min-w-0 shrink-0"
                >
                    <SelectBox
                        className={`${quietField} min-h-0 py-0 font-mono text-[13px] md:h-7 md:text-xs [&>svg]:hidden`}
                        popoverClassName="w-[min(20rem,calc(100vw-2rem))] font-mono"
                        aria-label={t(
                            'side_panel.tables_section.table.field_type'
                        )}
                        options={dataFieldOptions}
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
                        readonly={readonly}
                        modal={false}
                    />
                </span>
                <ColumnToggle
                    label={t('side_panel.tables_section.table.nullable')}
                    tooltip={
                        nullable
                            ? t('side_panel.tables_section.table.null')
                            : t('side_panel.tables_section.table.not_null')
                    }
                    isOn={nullable}
                    onChange={handleNullableToggle}
                    disabled={
                        readonly ||
                        primaryKey ||
                        requiresNotNull(field.type.name)
                    }
                    onClassName="bg-key-unique text-key-unique-foreground"
                >
                    <span className="font-mono text-[11px]">N</span>
                </ColumnToggle>
                <ColumnToggle
                    label={t('side_panel.tables_section.table.primary_key')}
                    isOn={primaryKey}
                    onChange={handlePrimaryKeyToggle}
                    disabled={readonly}
                    onClassName="bg-key-primary text-key-primary-foreground"
                >
                    <KeyRound className="size-3.5" />
                </ColumnToggle>
                <IconButton
                    icon={ChevronDown}
                    label={t(
                        'side_panel.tables_section.table.field_actions.title'
                    )}
                    aria-expanded={isOpen}
                    className={cn(
                        'transition-[color,background-color,rotate] duration-150 motion-reduce:transition-none',
                        isOpen && 'rotate-180'
                    )}
                    onClick={() => onOpen(isOpen ? undefined : field.id)}
                />
            </div>
        </ExpandableRow>
    );
};

/**
 * One column of a table: everything that is changed often in one line. A
 * table can have hundreds of them, so only those that change are drawn again.
 */
export const ColumnRow = React.memo(ColumnRowContent);
