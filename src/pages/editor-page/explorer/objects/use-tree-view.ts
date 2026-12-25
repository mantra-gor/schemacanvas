import { useCallback, useMemo, useState } from 'react';
import {
    readLocalConfig,
    writeLocalConfig,
} from '@/context/local-config-context/local-config-storage';
import {
    getSectionKey,
    OBJECT_SORTS,
    TABLE_GROUPINGS,
    type ObjectSort,
    type SectionId,
    type TableGrouping,
} from './object-tree';

const SECTION_IDS: SectionId[] = [
    'tables',
    'views',
    'relationships',
    'areas',
    'notes',
    'customTypes',
];

const getStorageKey = (id: SectionId) => `explorer_section_${id}`;

const readClosedSections = () =>
    SECTION_IDS.filter(
        (id) =>
            readLocalConfig(getStorageKey(id), ['open', 'closed'], 'open') ===
            'closed'
    ).map(getSectionKey);

const writeClosedSections = (closedKeys: ReadonlySet<string>) =>
    SECTION_IDS.forEach((id) =>
        writeLocalConfig(
            getStorageKey(id),
            closedKeys.has(getSectionKey(id)) ? 'closed' : 'open'
        )
    );

/** How the list is arranged. The browser remembers it. */
export const useTreeView = () => {
    const [sort, setSort] = useState<ObjectSort>(() =>
        readLocalConfig('explorer_sort', OBJECT_SORTS, 'custom')
    );
    const [grouping, setGrouping] = useState<TableGrouping>(() =>
        readLocalConfig('explorer_grouping', TABLE_GROUPINGS, 'none')
    );
    // Keys of sections and of groups in them
    const [closedKeys, setClosedKeys] = useState<ReadonlySet<string>>(
        () => new Set(readClosedSections())
    );

    const close = useCallback((keys: Iterable<string>) => {
        const closed = new Set(keys);
        setClosedKeys(closed);
        writeClosedSections(closed);
    }, []);

    return useMemo(
        () => ({
            sort,
            setSort: (newSort: ObjectSort) => {
                setSort(newSort);
                writeLocalConfig('explorer_sort', newSort);
            },
            grouping,
            setGrouping: (newGrouping: TableGrouping) => {
                setGrouping(newGrouping);
                writeLocalConfig('explorer_grouping', newGrouping);
            },
            closedKeys,
            /** Closes these headings and opens all others. */
            close,
            toggle: (key: string) => {
                const closed = new Set(closedKeys);
                if (!closed.delete(key)) closed.add(key);
                close(closed);
            },
        }),
        [sort, grouping, closedKeys, close]
    );
};
