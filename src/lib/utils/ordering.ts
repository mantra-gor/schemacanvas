/** "Area 2" comes before "Area 10". */
export const compareNames = new Intl.Collator(undefined, { numeric: true })
    .compare;

export interface OrderedItem {
    id: string;
    order?: number | null;
}

/** Items the user placed come first in their order, the rest use `fallback`. */
export const compareByOrder = <T extends OrderedItem>(
    a: T,
    b: T,
    fallback: (a: T, b: T) => number
): number => {
    const hasOrderA = a.order !== undefined && a.order !== null;
    const hasOrderB = b.order !== undefined && b.order !== null;

    if (hasOrderA && hasOrderB) {
        return a.order! - b.order! || fallback(a, b);
    }
    if (hasOrderA !== hasOrderB) {
        return hasOrderA ? -1 : 1;
    }
    return fallback(a, b);
};

/**
 * New order of every item after dragging one onto another. `sortedItems` must
 * be the complete list, not the filtered one, or hidden items lose their place.
 */
export const getOrderAfterMove = (
    sortedItems: OrderedItem[],
    activeId: string,
    overId: string
): Map<string, number> => {
    const ids = sortedItems.map(({ id }) => id);
    const from = ids.indexOf(activeId);
    const to = ids.indexOf(overId);

    if (from !== -1 && to !== -1) {
        ids.splice(to, 0, ...ids.splice(from, 1));
    }

    return new Map(ids.map((id, index) => [id, index]));
};
