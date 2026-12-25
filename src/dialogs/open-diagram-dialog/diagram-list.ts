import type { DiagramSummary } from '@/context/storage-context/storage-context';
import { databaseTypeToLabelMap } from '@/lib/databases';

export type DiagramSortKey =
    | 'name'
    | 'databaseType'
    | 'tableCount'
    | 'updatedAt';

export interface DiagramSort {
    key: DiagramSortKey;
    descending: boolean;
}

const compareBy: Record<
    DiagramSortKey,
    (a: DiagramSummary, b: DiagramSummary) => number
> = {
    name: (a, b) =>
        a.name.localeCompare(b.name, undefined, {
            numeric: true,
            sensitivity: 'base',
        }),
    databaseType: (a, b) =>
        databaseTypeToLabelMap[a.databaseType].localeCompare(
            databaseTypeToLabelMap[b.databaseType]
        ),
    tableCount: (a, b) => a.tableCount - b.tableCount,
    updatedAt: (a, b) => a.updatedAt.getTime() - b.updatedAt.getTime(),
};

export const getVisibleDiagrams = (
    diagrams: DiagramSummary[],
    search: string,
    { key, descending }: DiagramSort
): DiagramSummary[] => {
    const term = search.trim().toLocaleLowerCase();

    return diagrams
        .filter(({ name }) => name.toLocaleLowerCase().includes(term))
        .sort(
            (a, b) =>
                (descending ? -1 : 1) * compareBy[key](a, b) ||
                compareBy.name(a, b)
        );
};

/** Clicking the active column reverses it; names start from A, others high. */
export const toggleSort = (
    current: DiagramSort,
    key: DiagramSortKey
): DiagramSort =>
    current.key === key
        ? { key, descending: !current.descending }
        : { key, descending: key === 'updatedAt' || key === 'tableCount' };
