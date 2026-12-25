import type { ObjectRow, RowGroup, ObjectSection } from './object-tree';

/** Where each line of the tree is. All lines have the same height. */

/** Space below the last row of an open section. */
const SECTION_GAP = 8;

export interface GroupLayout {
    group: RowGroup;
    rowKeys: string[];
    isOpen: boolean;
    /** Distances from the top of the tree. */
    top: number;
    rowsTop: number;
    height: number;
}

export interface SectionLayout {
    section: ObjectSection;
    isOpen: boolean;
    top: number;
    height: number;
    groups: GroupLayout[];
}

/** A line that can have the keyboard focus. */
export interface TreeItem {
    key: string;
    top: number;
    /** How much of the visible part the headings above this line cover. */
    headingsHeight: number;
    parentKey?: string;
    /** Only headings can be open or closed. */
    isOpen?: boolean;
    row?: ObjectRow;
}

export interface TreeLayout {
    sections: SectionLayout[];
    items: TreeItem[];
    height: number;
}

export const layOutTree = (
    sections: ObjectSection[],
    lineHeight: number,
    isOpen: (key: string) => boolean
): TreeLayout => {
    const items: TreeItem[] = [];
    let top = 0;

    const layOutGroup = (
        { key: sectionKey, grouping }: ObjectSection,
        group: RowGroup
    ): GroupLayout => {
        const isGrouped = grouping !== 'none';
        const groupTop = top;
        const isGroupOpen = !isGrouped || isOpen(group.key);
        if (isGrouped) {
            items.push({
                key: group.key,
                top,
                headingsHeight: lineHeight,
                parentKey: sectionKey,
                isOpen: isGroupOpen,
            });
            top += lineHeight;
        }

        const rowsTop = top;
        if (isGroupOpen) {
            group.rows.forEach((row) => {
                items.push({
                    key: row.key,
                    top,
                    headingsHeight: isGrouped ? 2 * lineHeight : lineHeight,
                    parentKey: isGrouped ? group.key : sectionKey,
                    row,
                });
                top += lineHeight;
            });
        }
        return {
            group,
            rowKeys: group.rows.map(({ key }) => key),
            isOpen: isGroupOpen,
            top: groupTop,
            rowsTop,
            height: top - groupTop,
        };
    };

    const sectionLayouts = sections.map((section): SectionLayout => {
        const sectionTop = top;
        const isSectionOpen = isOpen(section.key);
        items.push({
            key: section.key,
            top,
            headingsHeight: 0,
            isOpen: isSectionOpen,
        });
        top += lineHeight;

        let groups: GroupLayout[] = [];
        if (isSectionOpen) {
            groups = section.groups.map((group) => layOutGroup(section, group));
            // The line that says that there is nothing yet
            if (section.count === 0) top += lineHeight;
            top += SECTION_GAP;
        }
        return {
            section,
            isOpen: isSectionOpen,
            top: sectionTop,
            height: top - sectionTop,
            groups,
        };
    });

    return { sections: sectionLayouts, items, height: top };
};

/** The part of the tree that is on screen. */
export interface Viewport {
    top: number;
    height: number;
}

export const isOnScreen = (
    { top, height }: { top: number; height: number },
    viewport: Viewport
): boolean =>
    top < viewport.top + viewport.height && viewport.top < top + height;

/** Rows above and below the screen that are ready before they are needed. */
const SPARE_ROWS = 6;

/** Which rows of a group have to exist: from `first` up to before `end`. */
export const getRowRange = (
    { group, isOpen, rowsTop }: GroupLayout,
    lineHeight: number,
    viewport: Viewport
): { first: number; end: number } => {
    if (!isOpen) return { first: 0, end: 0 };
    const toIndex = (y: number) => (y - rowsTop) / lineHeight;
    const clamp = (index: number) =>
        Math.min(group.rows.length, Math.max(0, index));
    return {
        first: clamp(Math.floor(toIndex(viewport.top)) - SPARE_ROWS),
        end: clamp(
            Math.ceil(toIndex(viewport.top + viewport.height)) + SPARE_ROWS
        ),
    };
};

/** How far to scroll so that a line is on screen and not below a heading. */
export const getScrollTopFor = (
    { top, headingsHeight }: TreeItem,
    lineHeight: number,
    viewport: Viewport
): number => {
    const highest = top - headingsHeight;
    const lowest = top + lineHeight - viewport.height;
    return Math.max(0, Math.min(highest, Math.max(lowest, viewport.top)));
};

/** The line that a key leads to, as in the file list of an editor. */
export const getItemForKey = (
    items: TreeItem[],
    currentKey: string,
    pressedKey: string
): TreeItem | undefined => {
    const index = items.findIndex(({ key }) => key === currentKey);
    const current = items[index];
    if (!current) return undefined;

    switch (pressedKey) {
        case 'ArrowDown':
            return items[index + 1];
        case 'ArrowUp':
            return items[index - 1];
        case 'Home':
            return items[0];
        case 'End':
            return items.at(-1);
        case 'ArrowRight': {
            const next = items[index + 1];
            return next?.parentKey === current.key ? next : undefined;
        }
        case 'ArrowLeft':
            return items.find(({ key }) => key === current.parentKey);
        default:
            return undefined;
    }
};
