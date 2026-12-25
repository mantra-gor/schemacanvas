import React, {
    useCallback,
    useEffect,
    useImperativeHandle,
    useMemo,
    useRef,
    useState,
} from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useDiagram } from '@/hooks/use-diagram';
import { useLayout } from '@/hooks/use-layout';
import { NoteField } from './note-field';
import { ObjectMenu } from './object-menu';
import {
    getObjectKey,
    getRowKey,
    type ObjectRow,
    type ObjectSection,
} from './object-tree';
import { getItemForKey, layOutTree, type TreeItem } from './tree-layout';
import { TreeRow } from './tree-row';
import { TreeSection } from './tree-section';
import { useAddChoices } from './use-add-choices';
import { useObjectActions } from './use-object-actions';
import { useViewport } from './use-viewport';

export interface ObjectTreeHandle {
    focusFirstRow: () => void;
    /** Shows the first object in the inspector and on the canvas. */
    openFirstRow: () => void;
}

export interface ObjectTreeViewProps {
    sections: ObjectSection[];
    /** What the rows were found by: marked in their texts. */
    search: string;
    closedKeys: ReadonlySet<string>;
    /** The rows are in the order that people can change. */
    isCustomOrder: boolean;
    isPhone: boolean;
    onToggle: (key: string) => void;
    /** Something is about to be added to this section. */
    onAdd: (sectionKey: string) => void;
}

/** Sections with their objects, like the outline of a code editor. */
export const ObjectTreeView = React.forwardRef<
    ObjectTreeHandle,
    ObjectTreeViewProps
>(function ObjectTreeView(
    { sections, search, closedKeys, isCustomOrder, isPhone, onToggle, onAdd },
    ref
) {
    const { t } = useTranslation();
    const { notes } = useDiagram();
    const { inspected } = useLayout();
    const actions = useObjectActions();
    const getAddChoices = useAddChoices();

    const lineHeight = isPhone ? 40 : 32;
    const isSearching = search !== '';
    const { sections: sectionLayouts, items } = useMemo(
        () =>
            layOutTree(
                isSearching
                    ? sections.filter(({ count }) => count > 0)
                    : sections,
                lineHeight,
                (key) => isSearching || !closedKeys.has(key)
            ),
        [sections, lineHeight, isSearching, closedKeys]
    );
    const { scrollRef, viewport, scrollTo } = useViewport(lineHeight);

    // ----- The line that has the keyboard focus, or gets it with Tab -----

    const [focusedKey, setFocusedKey] = useState<string>();
    const active: TreeItem | undefined =
        items.find(({ key }) => key === focusedKey) ?? items[0];

    const getLine = useCallback(
        (key: string) =>
            scrollRef.current?.querySelector<HTMLElement>(
                `[data-key="${CSS.escape(key)}"]`
            ),
        [scrollRef]
    );

    const focusItem = (item: TreeItem | undefined) => {
        if (!item) return;
        // A line that is off screen does not exist before this
        flushSync(() => setFocusedKey(item.key));
        scrollTo(item);
        getLine(item.key)?.focus({ preventScroll: true });
    };

    const firstRowItem = items.find(({ row }) => row);
    useImperativeHandle(ref, () => ({
        focusFirstRow: () => focusItem(firstRowItem),
        openFirstRow: () => {
            if (!firstRowItem?.row) return;
            actions.open(firstRowItem.row);
            actions.showOnCanvas(firstRowItem.row);
        },
    }));

    // ----- The line of the object that the inspector shows -----

    const inspectedKey = useMemo(
        () => inspected && getRowKey(sections, inspected),
        [sections, inspected]
    );
    const revealedKeyRef = useRef<string>();
    useEffect(() => {
        if (inspectedKey === revealedKeyRef.current) return;
        const item = items.find(({ key }) => key === inspectedKey);
        // Its section is closed, or the search did not find it: maybe later
        if (inspectedKey && !item) return;
        revealedKeyRef.current = inspectedKey;
        if (item) {
            setFocusedKey(item.key);
            scrollTo(item);
        }
    }, [inspectedKey, items, scrollTo]);

    // ----- What can be done with a line -----

    const rootRef = useRef<HTMLDivElement>(null);
    const [menu, setMenu] = useState<{ row: ObjectRow; anchor: DOMRect }>();
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [renamedKey, setRenamedKey] = useState<string>();
    const [editedNoteId, setEditedNoteId] = useState<string>();
    const [draggedKey, setDraggedKey] = useState<string>();

    const openMenu = useCallback((row: ObjectRow, anchor: DOMRect) => {
        // From a place on the page to a place in the list
        const { x, y } = rootRef.current!.getBoundingClientRect();
        const { width, height } = anchor;
        setMenu({
            row,
            anchor: new DOMRect(anchor.x - x, anchor.y - y, width, height),
        });
        setIsMenuOpen(true);
    }, []);

    const finishRenaming = useCallback(
        ({ key }: ObjectRow, isByKeyboard: boolean) => {
            setRenamedKey(undefined);
            if (isByKeyboard) getLine(key)?.focus({ preventScroll: true });
        },
        [getLine]
    );

    const edit = ({ key, kind, id }: ObjectRow) => {
        if (actions.isReadonly || kind === 'dependency') return;
        focusItem(items.find((item) => item.key === key));
        if (kind === 'note') {
            setEditedNoteId(id);
        } else {
            setRenamedKey(key);
        }
    };

    const remove = (row: ObjectRow) => {
        if (actions.isReadonly) return;
        const index = items.findIndex(({ key }) => key === row.key);
        const next = items[index + 1];
        const isLastInGroup = next?.parentKey !== items[index]?.parentKey;
        focusItem(isLastInGroup ? items[index - 1] : next);
        void actions.remove(row);
    };

    const toggle = (key: string) => {
        if (isSearching) return;
        flushSync(() => onToggle(key));
        // Some of its lines may have been scrolled past the heading
        const heading = items.find((item) => item.key === key);
        if (heading) scrollTo(heading);
    };

    const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
        const isShortcut = event.metaKey || event.ctrlKey || event.altKey;
        if (!active || draggedKey || isShortcut) return;
        const { key, row, isOpen } = active;

        switch (event.key) {
            case 'ArrowDown':
            case 'ArrowUp':
            case 'Home':
            case 'End':
                focusItem(getItemForKey(items, key, event.key));
                break;
            case 'ArrowRight':
            case 'ArrowLeft':
                if (isOpen === (event.key === 'ArrowLeft') && !isSearching) {
                    toggle(key);
                } else {
                    focusItem(getItemForKey(items, key, event.key));
                }
                break;
            case 'Enter':
            case ' ':
                // Not for the buttons in the line
                if ((event.target as Element).closest('button')) return;
                if (row) actions.open(row);
                else toggle(key);
                break;
            case 'F2':
                if (row) edit(row);
                break;
            case 'Delete':
            case 'Backspace':
                if (row) remove(row);
                break;
            default:
                return;
        }
        // Otherwise the canvas deletes what is selected there
        event.preventDefault();
        event.stopPropagation();
    };

    const editedNote = notes.find(({ id }) => id === editedNoteId);
    const noteLine =
        editedNote &&
        getLine(getObjectKey({ kind: 'note', id: editedNote.id }));

    return (
        <div ref={rootRef} className="relative flex min-h-0 flex-1 flex-col">
            <div
                ref={scrollRef}
                role="tree"
                tabIndex={-1}
                aria-label={t('explorer.objects')}
                className="min-h-0 flex-1 scrollbar-thin overflow-y-auto overscroll-contain outline-hidden"
                onKeyDown={handleKeyDown}
                onFocus={({ target }) => {
                    const line = target.closest<HTMLElement>('[data-key]');
                    if (line) setFocusedKey(line.dataset.key);
                }}
            >
                {sectionLayouts.map((layout, index) => (
                    <TreeSection
                        key={layout.section.key}
                        layout={layout}
                        position={index + 1}
                        setSize={sectionLayouts.length}
                        lineHeight={lineHeight}
                        viewport={viewport}
                        activeKey={active?.key}
                        draggedKey={draggedKey}
                        canToggle={!isSearching}
                        isPhone={isPhone}
                        actions={actions}
                        addChoices={getAddChoices(layout.section.id)}
                        onAdd={({ add }) => {
                            onAdd(layout.section.key);
                            add();
                        }}
                        onToggle={toggle}
                        onDragChange={setDraggedKey}
                        renderRow={(row, place) => (
                            <TreeRow
                                key={row.key}
                                row={row}
                                {...place}
                                lineHeight={lineHeight}
                                search={search}
                                isActive={row.key === active?.key}
                                isInspected={row.key === inspectedKey}
                                isRenaming={row.key === renamedKey}
                                isMenuOpen={
                                    isMenuOpen && row.key === menu?.row.key
                                }
                                canMove={
                                    isCustomOrder &&
                                    !isSearching &&
                                    !actions.isReadonly &&
                                    layout.section.id !== 'relationships'
                                }
                                isPhone={isPhone}
                                actions={actions}
                                onOpenMenu={openMenu}
                                onRenamed={finishRenaming}
                            />
                        )}
                    />
                ))}
            </div>
            {menu ? (
                <ObjectMenu
                    row={menu.row}
                    anchor={menu.anchor}
                    isOpen={isMenuOpen}
                    actions={actions}
                    onClose={() => setIsMenuOpen(false)}
                    onEdit={() => edit(menu.row)}
                    onRemove={() => remove(menu.row)}
                    onFocusReleased={() => focusItem(active)}
                />
            ) : null}
            {editedNote && noteLine ? (
                <NoteField
                    content={editedNote.content}
                    anchor={noteLine}
                    onChange={(content) =>
                        actions.setNoteContent(editedNote.id, content)
                    }
                    onClose={() => {
                        setEditedNoteId(undefined);
                        focusItem(active);
                    }}
                />
            ) : null}
        </div>
    );
});
