import React from 'react';
import {
    ChevronsDownUp,
    ChevronsUpDown,
    Eye,
    SlidersHorizontal,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/dropdown-menu/dropdown-menu';
import { useLocalConfig } from '@/hooks/use-local-config';
import { LineButton } from './line-button';
import {
    OBJECT_SORTS,
    type ObjectSort,
    type TableGrouping,
} from './object-tree';

export interface ListOptionsProps {
    sort: ObjectSort;
    onSortChange: (sort: ObjectSort) => void;
    grouping: TableGrouping;
    /** Not every database has schemas. */
    groupings: TableGrouping[];
    onGroupingChange: (grouping: TableGrouping) => void;
    isAnyHidden: boolean;
    onShowEverything: () => void;
    isAnyClosed: boolean;
    onExpandAll: () => void;
    onCollapseAll: () => void;
}

/** How the list is arranged, and what the canvas shows of it. */
export const ListOptions: React.FC<ListOptionsProps> = ({
    sort,
    onSortChange,
    grouping,
    groupings,
    onGroupingChange,
    isAnyHidden,
    onShowEverything,
    isAnyClosed,
    onExpandAll,
    onCollapseAll,
}) => {
    const { t } = useTranslation();
    const { showDBViews, setShowDBViews } = useLocalConfig();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <LineButton
                    icon={SlidersHorizontal}
                    label={t('explorer.view_options')}
                    className="size-8"
                />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-52">
                <DropdownMenuLabel>{t('explorer.sort_by')}</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                    value={sort}
                    onValueChange={(value) => onSortChange(value as ObjectSort)}
                >
                    {OBJECT_SORTS.map((option) => (
                        <DropdownMenuRadioItem key={option} value={option}>
                            {t(`side_panel.tables_section.sort.${option}`)}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>
                    {t('explorer.group_tables_by')}
                </DropdownMenuLabel>
                <DropdownMenuRadioGroup
                    value={grouping}
                    onValueChange={(value) =>
                        onGroupingChange(value as TableGrouping)
                    }
                >
                    {groupings.map((option) => (
                        <DropdownMenuRadioItem key={option} value={option}>
                            {t(`explorer.group.${option}`)}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <DropdownMenuCheckboxItem
                    checked={showDBViews}
                    onCheckedChange={setShowDBViews}
                >
                    {t('menu.view.show_views')}
                </DropdownMenuCheckboxItem>
                <DropdownMenuItem
                    disabled={!isAnyHidden}
                    onSelect={onShowEverything}
                >
                    <Eye className="size-4 opacity-70" />
                    {t('explorer.show_everything')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {isAnyClosed ? (
                    <DropdownMenuItem onSelect={onExpandAll}>
                        <ChevronsUpDown className="size-4 opacity-70" />
                        {t('explorer.expand_all')}
                    </DropdownMenuItem>
                ) : (
                    <DropdownMenuItem onSelect={onCollapseAll}>
                        <ChevronsDownUp className="size-4 opacity-70" />
                        {t('side_panel.tables_section.collapse')}
                    </DropdownMenuItem>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
};
