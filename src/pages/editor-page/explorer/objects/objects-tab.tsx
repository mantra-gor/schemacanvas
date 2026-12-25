import React, { useDeferredValue, useMemo, useRef, useState } from 'react';
import { EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { useDiagramFilter } from '@/context/diagram-filter-context/use-diagram-filter';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useDiagram } from '@/hooks/use-diagram';
import { useLocalConfig } from '@/hooks/use-local-config';
import { supportsCustomTypes } from '@/lib/domain/database-capabilities';
import { databasesWithSchemas } from '@/lib/domain/db-schema';
import { ListOptions } from './list-options';
import { ObjectSearch } from './object-search';
import {
    buildObjectTree,
    getHiddenTableIds,
    TABLE_GROUPINGS,
} from './object-tree';
import { ObjectTreeView, type ObjectTreeHandle } from './object-tree-view';
import { useTreeView } from './use-tree-view';

/** Everything that is in the diagram, as a list. */
export const ObjectsTab: React.FC = () => {
    const { t } = useTranslation();
    const { isMd } = useBreakpoint('md');
    const {
        tables,
        relationships,
        dependencies,
        areas,
        notes,
        customTypes,
        databaseType,
    } = useDiagram();
    const {
        filter,
        loading: isFilterLoading,
        resetFilter,
    } = useDiagramFilter();
    const { showDBViews, setShowDBViews } = useLocalConfig();
    const { sort, setSort, grouping, setGrouping, closedKeys, close, toggle } =
        useTreeView();
    const treeRef = useRef<ObjectTreeHandle>(null);
    const [search, setSearch] = useState('');
    // Typing stays fast while a large list is being searched
    const deferredSearch = useDeferredValue(search.trim());

    const hiddenTableIds = useMemo(
        () => getHiddenTableIds({ tables, filter, showDBViews, databaseType }),
        [tables, filter, showDBViews, databaseType]
    );
    const groupings = TABLE_GROUPINGS.filter(
        (option) =>
            option !== 'schema' || databasesWithSchemas.includes(databaseType)
    );
    const usedGrouping = groupings.includes(grouping) ? grouping : 'none';
    const sections = useMemo(
        () =>
            buildObjectTree({
                tables,
                relationships,
                dependencies,
                areas,
                notes,
                customTypes: supportsCustomTypes(databaseType)
                    ? customTypes
                    : undefined,
                databaseType,
                hiddenTableIds,
                search: deferredSearch,
                sort,
                grouping: usedGrouping,
            }),
        [
            tables,
            relationships,
            dependencies,
            areas,
            notes,
            customTypes,
            databaseType,
            hiddenTableIds,
            deferredSearch,
            sort,
            usedGrouping,
        ]
    );
    const isAnyFound = sections.some(({ count }) => count > 0);
    const hiddenCount = isFilterLoading ? 0 : hiddenTableIds.size;

    const showEverything = () => {
        resetFilter();
        setShowDBViews(true);
    };

    return (
        <>
            <div className="flex shrink-0 items-center gap-1 p-2">
                <ObjectSearch
                    value={search}
                    onChange={setSearch}
                    onArrowDown={() => treeRef.current?.focusFirstRow()}
                    onEnter={() => treeRef.current?.openFirstRow()}
                />
                <ListOptions
                    sort={sort}
                    onSortChange={setSort}
                    grouping={usedGrouping}
                    groupings={groupings}
                    onGroupingChange={setGrouping}
                    isAnyHidden={hiddenCount > 0}
                    onShowEverything={showEverything}
                    isAnyClosed={closedKeys.size > 0}
                    onExpandAll={() => close([])}
                    onCollapseAll={() =>
                        close(
                            sections.flatMap(({ key, groups }) => [
                                key,
                                ...groups.map((group) => group.key),
                            ])
                        )
                    }
                />
            </div>
            {hiddenCount > 0 ? (
                <div className="flex h-8 shrink-0 items-center gap-2 border-y bg-muted/50 pr-1 pl-3 text-xs text-muted-foreground max-md:h-10">
                    <EyeOff aria-hidden="true" className="size-3.5" />
                    <span className="flex-1 truncate tabular-nums">
                        {hiddenCount === tables.length
                            ? t('side_panel.tables_section.all_hidden')
                            : t('explorer.hidden', { count: hiddenCount })}
                    </span>
                    <Button
                        variant="link"
                        size="sm"
                        className="h-full px-2"
                        onClick={showEverything}
                    >
                        {t('side_panel.tables_section.show_all')}
                    </Button>
                </div>
            ) : null}
            {isAnyFound || !deferredSearch ? (
                <ObjectTreeView
                    ref={treeRef}
                    sections={sections}
                    search={deferredSearch}
                    closedKeys={closedKeys}
                    isCustomOrder={sort === 'custom'}
                    isPhone={!isMd}
                    onToggle={toggle}
                    onAdd={(sectionKey) => {
                        setSearch('');
                        if (closedKeys.has(sectionKey)) toggle(sectionKey);
                    }}
                />
            ) : (
                <p
                    role="status"
                    className="px-4 py-6 text-center text-[13px] wrap-anywhere text-muted-foreground"
                >
                    {t('explorer.nothing_found', { search: deferredSearch })}
                    <Button
                        variant="link"
                        size="sm"
                        className="mx-auto mt-1 flex"
                        onClick={() => setSearch('')}
                    >
                        {t('explorer.clear_search')}
                    </Button>
                </p>
            )}
        </>
    );
};
