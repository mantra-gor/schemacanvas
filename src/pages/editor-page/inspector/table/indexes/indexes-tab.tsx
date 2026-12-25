import React, { useMemo } from 'react';
import { ListTree, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { ItemsPage } from '../items-page';
import type { TableItemsProps } from '../table-items';
import { IndexRow } from './index-row';

export interface IndexesTabProps extends TableItemsProps {
    onAddUnique: () => void;
}

/** The primary key and the indexes of a table. */
export const IndexesTab: React.FC<IndexesTabProps> = ({
    table,
    openId,
    onOpen,
    newId,
    onAdd,
    onAddUnique,
}) => {
    const { t } = useTranslation();
    const primaryKeyFirst = useMemo(
        () =>
            [...table.indexes].sort(
                (a, b) => Number(!!b.isPrimaryKey) - Number(!!a.isPrimaryKey)
            ),
        [table.indexes]
    );

    return (
        <ItemsPage
            isEmpty={primaryKeyFirst.length === 0}
            emptyIcon={ListTree}
            emptyText={t('inspector.no_indexes')}
            actions={
                <>
                    <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 max-md:h-10"
                        onClick={onAdd}
                    >
                        <Plus />
                        {t('side_panel.tables_section.table.add_index')}
                    </Button>
                    <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 max-md:h-10"
                        onClick={onAddUnique}
                    >
                        <Plus />
                        {t('side_panel.tables_section.table.add_unique')}
                    </Button>
                </>
            }
        >
            <ul aria-label={t('side_panel.tables_section.table.indexes')}>
                {primaryKeyFirst.map((index) => (
                    <IndexRow
                        key={index.id}
                        table={table}
                        index={index}
                        isOpen={openId === index.id}
                        onOpenChange={(isOpen) =>
                            onOpen(isOpen ? index.id : undefined)
                        }
                        isNew={newId === index.id}
                    />
                ))}
            </ul>
        </ItemsPage>
    );
};
