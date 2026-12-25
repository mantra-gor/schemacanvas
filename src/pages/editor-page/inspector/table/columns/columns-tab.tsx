import React, { useCallback, useMemo } from 'react';
import { arrayMove } from '@dnd-kit/sortable';
import { Columns3, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { useDiagram } from '@/hooks/use-diagram';
import { flushDebounced } from '@/hooks/use-debounce-v2';
import { reorderTableFields } from '@/lib/domain/db-index';
import { getForeignKeysOfTable } from '../../foreign-keys';
import { sectionHeading } from '../../parts/styles';
import { SortableList } from '../../parts/sortable-list';
import { ItemsPage } from '../items-page';
import type { TableItemsProps } from '../table-items';
import { ColumnRow } from './column-row';

/** The columns of a table or view in their order. */
export const ColumnsTab: React.FC<TableItemsProps> = ({
    table,
    openId,
    onOpen,
    newId,
    onAdd,
}) => {
    const { t } = useTranslation();
    const { relationships, updateTable, readonly } = useDiagram();
    const { fields } = table;
    const foreignKeys = useMemo(
        () => getForeignKeysOfTable(table.id, relationships),
        [table.id, relationships]
    );

    const ids = useMemo(() => fields.map(({ id }) => id), [fields]);

    const moveColumn = (from: number, to: number) =>
        updateTable(
            table.id,
            reorderTableFields(table, arrayMove(fields, from, to))
        );

    const goToNextColumn = useCallback(
        async (name: HTMLInputElement) => {
            const nextRow = name.closest('li')?.nextElementSibling;
            if (nextRow) {
                const nextName = nextRow.querySelector('input');
                nextName?.focus();
                nextName?.select();
            } else if (!readonly) {
                // The name and the new column are two steps that can be undone
                flushDebounced();
                await Promise.resolve();
                onAdd();
            }
        },
        [readonly, onAdd]
    );

    return (
        <ItemsPage
            isEmpty={fields.length === 0}
            emptyIcon={Columns3}
            emptyText={t('inspector.no_columns')}
            actions={
                <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 max-md:h-10"
                    onClick={onAdd}
                >
                    <Plus />
                    {t('side_panel.tables_section.table.add_field')}
                </Button>
            }
        >
            <div
                aria-hidden="true"
                className={`sticky -top-3 z-10 -mt-3 mb-1 flex h-8 shrink-0 items-center border-b bg-card pr-[33px] pl-5 max-md:pr-[45px] max-md:pl-8 ${sectionHeading}`}
            >
                <span className="flex-1 px-1.5">
                    {t('side_panel.tables_section.table.field_name')}
                </span>
                <span className="px-1.5">
                    {t('side_panel.tables_section.table.field_type')}
                </span>
                <span className="w-8 text-center max-md:w-10">
                    {t('inspector.null')}
                </span>
                <span className="w-8 text-center max-md:w-10">
                    {t('inspector.key')}
                </span>
            </div>
            <SortableList
                label={t('side_panel.tables_section.table.fields')}
                ids={ids}
                onMove={moveColumn}
            >
                {fields.map((field) => (
                    <ColumnRow
                        key={field.id}
                        table={table}
                        field={field}
                        foreignKey={foreignKeys.get(field.id)}
                        isOpen={openId === field.id}
                        onOpen={onOpen}
                        isNew={newId === field.id}
                        onEnter={goToNextColumn}
                    />
                ))}
            </SortableList>
        </ItemsPage>
    );
};
