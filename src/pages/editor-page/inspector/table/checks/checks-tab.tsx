import React from 'react';
import { ListChecks, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { ItemsPage } from '../items-page';
import type { TableItemsProps } from '../table-items';
import { CheckRow } from './check-row';

/** The rules that every row of a table has to meet. */
export const ChecksTab: React.FC<TableItemsProps> = ({
    table,
    openId,
    onOpen,
    newId,
    onAdd,
}) => {
    const { t } = useTranslation();
    const checks = table.checkConstraints ?? [];

    return (
        <ItemsPage
            isEmpty={checks.length === 0}
            emptyIcon={ListChecks}
            emptyText={t('inspector.no_checks')}
            actions={
                <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 max-md:h-10"
                    onClick={onAdd}
                >
                    <Plus />
                    {t('side_panel.tables_section.table.add_check')}
                </Button>
            }
        >
            <ul
                aria-label={t(
                    'side_panel.tables_section.table.check_constraints'
                )}
            >
                {checks.map((check) => (
                    <CheckRow
                        key={check.id}
                        tableId={table.id}
                        check={check}
                        isOpen={openId === check.id}
                        onOpenChange={(isOpen) =>
                            onOpen(isOpen ? check.id : undefined)
                        }
                        isNew={newId === check.id}
                    />
                ))}
            </ul>
        </ItemsPage>
    );
};
