import React from 'react';
import { useTranslation } from 'react-i18next';
import { ObjectChip } from '@/components/object-chip/object-chip';
import { focusRing } from '@/components/styles';
import { useDiagram } from '@/hooks/use-diagram';
import { useLayout } from '@/hooks/use-layout';
import { getFieldTypeText } from '@/lib/domain/db-field';
import { cn } from '@/lib/utils';
import { KeyBadge } from './key-badge';

export interface TableCardProps {
    tableId: string;
    /** The columns that take part in the connection. */
    fieldIds?: string[];
    /** These columns hold the foreign key. */
    isForeignKey?: boolean;
}

/** A small picture of a table, as an end of a connection. */
export const TableCard: React.FC<TableCardProps> = ({
    tableId,
    fieldIds = [],
    isForeignKey,
}) => {
    const { t } = useTranslation();
    const { getTable, getField, databaseType } = useDiagram();
    const { inspect } = useLayout();
    const table = getTable(tableId);

    if (!table) return null;

    return (
        <div className="overflow-hidden rounded-lg border bg-table">
            <button
                type="button"
                title={t('inspector.show_table', { name: table.name })}
                className={cn(
                    'flex h-8 w-full items-center gap-2 bg-table-header px-2 text-left text-table-header-foreground max-md:h-10',
                    focusRing,
                    'focus-visible:ring-inset'
                )}
                onClick={() => inspect({ kind: 'table', id: tableId })}
            >
                <ObjectChip
                    kind={table.isView ? 'view' : 'table'}
                    color={table.color}
                    className="size-4 [&_svg]:size-3"
                />
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
                    {table.name}
                </span>
                {table.schema ? (
                    <span className="max-w-1/3 truncate text-xs opacity-70">
                        {table.schema}
                    </span>
                ) : null}
            </button>
            {fieldIds.map((fieldId) => {
                const field = getField(tableId, fieldId);
                if (!field) return null;
                const typeText = getFieldTypeText(field, databaseType);

                return (
                    <div
                        key={fieldId}
                        className="flex h-8 items-center gap-1.5 border-t border-table-divider px-2.5 text-xs first-of-type:border-t-0"
                    >
                        <span
                            title={field.name}
                            className="min-w-0 truncate font-medium"
                        >
                            {field.name}
                        </span>
                        {field.primaryKey ? <KeyBadge kind="primary" /> : null}
                        {isForeignKey ? <KeyBadge kind="foreign" /> : null}
                        {field.unique && !field.primaryKey ? (
                            <KeyBadge kind="unique" />
                        ) : null}
                        <span
                            title={typeText}
                            className="ml-auto max-w-1/2 shrink-0 truncate pl-2 font-mono text-muted-foreground"
                        >
                            {typeText}
                        </span>
                    </div>
                );
            })}
        </div>
    );
};
