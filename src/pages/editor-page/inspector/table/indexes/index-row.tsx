import React from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { focusRing } from '@/components/styles';
import type { DBIndex } from '@/lib/domain/db-index';
import type { DBTable } from '@/lib/domain/db-table';
import { cn } from '@/lib/utils';
import { ExpandableRow } from '../../parts/expandable-row';
import { KeyBadge } from '../../parts/key-badge';
import { IndexDetails } from './index-details';

export interface IndexRowProps {
    table: DBTable;
    index: DBIndex;
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    /** It was just added: the list of columns opens. */
    isNew: boolean;
}

/** One index. The primary key follows the columns and is only shown. */
export const IndexRow: React.FC<IndexRowProps> = ({
    table,
    index,
    isOpen,
    onOpenChange,
    isNew,
}) => {
    const { t } = useTranslation();
    const columns = index.fieldIds
        .flatMap(
            (id) => table.fields.find((field) => field.id === id)?.name ?? []
        )
        .join(', ');

    const summary = (
        <>
            <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium">
                    {index.name ||
                        t(
                            index.isPrimaryKey
                                ? 'side_panel.tables_section.table.primary_key'
                                : 'side_panel.tables_section.table.index_actions.title'
                        )}
                </span>
                <span
                    title={columns}
                    className={cn(
                        'block truncate text-xs text-muted-foreground',
                        columns && 'font-mono'
                    )}
                >
                    {columns || t('inspector.no_index_columns')}
                </span>
                {index.comments ? (
                    <span className="line-clamp-2 pt-0.5 text-xs text-muted-foreground">
                        {index.comments}
                    </span>
                ) : null}
            </span>
            {index.isPrimaryKey ? (
                <KeyBadge kind="primary" />
            ) : index.unique ? (
                <KeyBadge kind="unique" />
            ) : null}
        </>
    );
    const line = 'flex w-full items-center gap-2 px-2 py-1.5 text-left';

    if (index.isPrimaryKey) {
        return <li className={cn(line, 'pr-[30px]')}>{summary}</li>;
    }

    return (
        <ExpandableRow
            isOpen={isOpen}
            details={<IndexDetails table={table} index={index} isNew={isNew} />}
        >
            <button
                type="button"
                aria-expanded={isOpen}
                className={cn(
                    line,
                    'rounded-lg transition-colors hover:bg-accent',
                    focusRing
                )}
                onClick={() => onOpenChange(!isOpen)}
            >
                {summary}
                <ChevronDown
                    className={cn(
                        'size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none',
                        isOpen && 'rotate-180'
                    )}
                />
            </button>
        </ExpandableRow>
    );
};
