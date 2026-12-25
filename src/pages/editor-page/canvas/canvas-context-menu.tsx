import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuLabel,
    ContextMenuSeparator,
    ContextMenuShortcut,
    ContextMenuSub,
    ContextMenuSubContent,
    ContextMenuSubTrigger,
    ContextMenuTrigger,
} from '@/components/context-menu/context-menu';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useDiagram } from '@/hooks/use-diagram';
import { useDialog } from '@/hooks/use-dialog';
import { useReactFlow } from '@xyflow/react';
import React, { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    BoxSelect,
    Check,
    ChevronsDownUp,
    ChevronsUpDown,
    ClipboardPaste,
    Copy,
    CopyPlus,
    FileCode2,
    LayoutGrid,
    Palette,
    Pencil,
    Plus,
    Scissors,
    SlidersHorizontal,
    Trash2,
    Ungroup,
} from 'lucide-react';
import { ObjectChip } from '@/components/object-chip/object-chip';
import type { ObjectKind } from '@/components/object-chip/object-icons';
import { objectIcons } from '@/components/object-chip/object-icons';
import { useDiagramFilter } from '@/context/diagram-filter-context/use-diagram-filter';
import { useLocalConfig } from '@/hooks/use-local-config';
import { useCanvas } from '@/hooks/use-canvas';
import { useLayout } from '@/hooks/use-layout';
import { defaultSchemas } from '@/lib/data/default-schemas';
import { arrangeTablesForArea } from '@/lib/utils/area-utils';
import { findFreePosition, getBoundingRect } from '@/lib/utils/rect-utils';
import { useCanvasClipboard } from '@/hooks/use-canvas-clipboard';
import { colorOptions, randomColor } from '@/lib/colors';
import type { DBTable } from '@/lib/domain/db-table';
import {
    getTableDimensions,
    TABLE_MINIMIZED_FIELDS,
} from '@/lib/domain/db-table';
import type { Area } from '@/lib/domain/area';
import { generateId } from '@/lib/utils';
import {
    KeyboardShortcutAction,
    keyboardShortcutsForOS,
} from '@/context/keyboard-shortcuts-context/keyboard-shortcuts';
import { useAutoArrange } from './hooks/use-auto-arrange';

const {
    table: TableIcon,
    view: ViewIcon,
    relationship: RelationshipIcon,
    area: AreaIcon,
    note: NoteIcon,
} = objectIcons;

type MenuTarget =
    | { kind: 'pane' }
    | { kind: 'table'; id: string }
    | { kind: 'area'; id: string }
    | { kind: 'note'; id: string }
    | {
          kind: 'selection';
          tableIds: string[];
          areaIds: string[];
          noteIds: string[];
      };

/** Says at the top of the menu what it is about. */
const MenuTitle: React.FC<{
    kind: ObjectKind;
    color: string;
    children: string;
}> = ({ kind, color, children }) => (
    <>
        <ContextMenuLabel className="flex max-w-60 items-center gap-2 text-sm font-semibold tracking-normal text-foreground normal-case">
            <ObjectChip kind={kind} color={color} />
            <span className="truncate">{children}</span>
        </ContextMenuLabel>
        <ContextMenuSeparator />
    </>
);

const shortcutLabel = (action: KeyboardShortcutAction) =>
    keyboardShortcutsForOS[action].keyCombinationLabel;

/** Right-clicks here keep the browser's own menu (copy, paste, spelling). */
const keepsNativeMenu = (element: Element) =>
    !!element.closest(
        'input, textarea, select, [contenteditable="true"], .monaco-editor'
    );

const NODE_TYPES = ['table', 'area', 'note'] as const;
type MenuNodeType = (typeof NODE_TYPES)[number];

const isMenuNodeType = (type: string | undefined): type is MenuNodeType =>
    !!type && (NODE_TYPES as readonly string[]).includes(type);

export const CanvasContextMenu: React.FC<React.PropsWithChildren> = ({
    children,
}) => {
    const {
        createTable,
        readonly,
        createArea,
        databaseType,
        createNote,
        areas,
        tables,
        notes,
        relationships,
        updateArea,
        updateNote,
        updateTablesState,
        addDiagramElements,
    } = useDiagram();
    const { schemasDisplayed } = useDiagramFilter();
    const { openCreateRelationshipDialog, openImportDatabaseDialog } =
        useDialog();
    const { screenToFlowPosition, getNodes, getNode, setNodes, setEdges } =
        useReactFlow();
    const { t } = useTranslation();
    const { showDBViews } = useLocalConfig();
    const {
        setEditTableModeTable,
        startFloatingEdgeCreation,
        events: canvasEvents,
    } = useCanvas();
    const { inspect } = useLayout();
    const autoArrange = useAutoArrange();
    const clipboard = useCanvasClipboard();
    const { isMd: isDesktop } = useBreakpoint('md');

    const [target, setTarget] = useState<MenuTarget>({ kind: 'pane' });
    const [flowPosition, setFlowPosition] = useState({ x: 0, y: 0 });

    // Decides what was right-clicked before the menu opens.
    const onContextMenuCapture = useCallback(
        (event: React.MouseEvent) => {
            const element = event.target as Element;
            if (keepsNativeMenu(element)) {
                event.stopPropagation();
                return;
            }
            const onCanvas = element.closest(
                '.react-flow__pane, .react-flow__node, .react-flow__nodesselection, .react-flow__selection'
            );
            if (!onCanvas) {
                // Toolbars, panels and the minimap have no canvas menu.
                event.stopPropagation();
                return;
            }

            setFlowPosition(
                screenToFlowPosition({ x: event.clientX, y: event.clientY })
            );

            const visibleSelected = () =>
                getNodes().filter(
                    (node) =>
                        node.selected &&
                        !node.hidden &&
                        isMenuNodeType(node.type)
                );

            const selectionTarget = (): MenuTarget => {
                const selected = visibleSelected();
                return {
                    kind: 'selection',
                    tableIds: selected
                        .filter((n) => n.type === 'table')
                        .map((n) => n.id),
                    areaIds: selected
                        .filter((n) => n.type === 'area')
                        .map((n) => n.id),
                    noteIds: selected
                        .filter((n) => n.type === 'note')
                        .map((n) => n.id),
                };
            };

            if (element.closest('.react-flow__nodesselection')) {
                setTarget(selectionTarget());
                return;
            }

            const nodeElement = element.closest('.react-flow__node');
            const nodeId = nodeElement?.getAttribute('data-id');
            const node = nodeId ? getNode(nodeId) : undefined;
            if (!node || !isMenuNodeType(node.type)) {
                setTarget({ kind: 'pane' });
                return;
            }

            if (node.selected && visibleSelected().length > 1) {
                setTarget(selectionTarget());
                return;
            }

            // Like a left click: the menu acts on the clicked element.
            if (!node.selected) {
                setNodes((nds) =>
                    nds.map((n) => {
                        const selected = n.id === node.id;
                        return n.selected === selected ? n : { ...n, selected };
                    })
                );
                setEdges((eds) =>
                    eds.map((e) => (e.selected ? { ...e, selected: false } : e))
                );
            }
            setTarget({ kind: node.type, id: node.id });
        },
        [screenToFlowPosition, getNodes, getNode, setNodes, setEdges]
    );

    // ----- Creating -----

    const defaultSchema = useCallback(() => {
        if (schemasDisplayed.length === 0) return undefined;
        const defaultSchemaName = defaultSchemas[databaseType];
        return (
            schemasDisplayed.find((s) => s.name === defaultSchemaName)?.name ??
            schemasDisplayed[0]?.name
        );
    }, [schemasDisplayed, databaseType]);

    const createTableHandler = useCallback(
        async (isView: boolean) => {
            const newTable = await createTable({
                x: flowPosition.x,
                y: flowPosition.y,
                schema: defaultSchema(),
                ...(isView ? { isView: true } : {}),
            });
            setEditTableModeTable({ tableId: newTable.id });
            inspect({ kind: 'table', id: newTable.id });
        },
        [
            createTable,
            flowPosition,
            defaultSchema,
            setEditTableModeTable,
            inspect,
        ]
    );

    const createAreaHandler = useCallback(async () => {
        const { id } = await createArea({ ...flowPosition });
        inspect({ kind: 'area', id });
    }, [createArea, flowPosition, inspect]);

    const createNoteHandler = useCallback(async () => {
        const { id } = await createNote({ ...flowPosition });
        inspect({ kind: 'note', id });
    }, [createNote, flowPosition, inspect]);

    const importSqlDbmlHandler = useCallback(() => {
        queueMicrotask(() => {
            openImportDatabaseDialog({
                databaseType,
                importMethods: ['ddl', 'dbml'],
            });
        });
    }, [openImportDatabaseDialog, databaseType]);

    // ----- Editing elements -----

    const areaRectOf = useCallback(
        (area: Area) => {
            const node = getNode(area.id);
            return {
                x: node?.position.x ?? area.x,
                y: node?.position.y ?? area.y,
                width: node?.measured?.width ?? area.width,
                height: node?.measured?.height ?? area.height,
            };
        },
        [getNode]
    );

    /** Places the tables inside the area, growing it when needed. */
    const arrangeIntoArea = useCallback(
        (
            area: Area,
            rect: { x: number; y: number; width: number; height: number },
            tableIds: string[]
        ) => {
            const moving = new Set(tableIds);
            const areaTables = [
                ...tables.filter(
                    (t) => t.parentAreaId === area.id && !moving.has(t.id)
                ),
                ...tables.filter((t) => moving.has(t.id)),
            ];
            if (areaTables.length === 0) return;
            const { positions, requiredWidth, requiredHeight } =
                arrangeTablesForArea(areaTables, relationships, rect);
            const positionById = new Map(positions.map((p) => [p.id, p]));

            if (requiredWidth > rect.width || requiredHeight > rect.height) {
                updateArea(area.id, {
                    width: Math.max(rect.width, requiredWidth),
                    height: Math.max(rect.height, requiredHeight),
                });
            }
            updateTablesState(
                (current) =>
                    current.map((table) => {
                        const position = positionById.get(table.id);
                        if (!position) return table;
                        return {
                            id: table.id,
                            parentAreaId: area.id,
                            x: position.x,
                            y: position.y,
                        };
                    }),
                { updateHistory: true }
            );
        },
        [tables, relationships, updateArea, updateTablesState]
    );

    /**
     * A table belongs to the area it lies in, so taking it out means moving
     * it. The tables of one area move together, just far enough to be clear
     * of all areas, notes and other tables.
     */
    const moveTablesOutOfAreas = useCallback(
        (tableIds: string[]) => {
            const ids = new Set(tableIds);
            const rectOf = (table: DBTable) => {
                const node = getNode(table.id);
                const { width, height } = getTableDimensions(table);
                return {
                    x: table.x,
                    y: table.y,
                    width: node?.measured?.width ?? width,
                    height: node?.measured?.height ?? height,
                };
            };
            const leaving = tables.filter(
                (table) =>
                    ids.has(table.id) &&
                    areas.some((area) => area.id === table.parentAreaId)
            );
            const leavingIds = new Set(leaving.map((table) => table.id));
            const obstacles = [
                ...areas.map(areaRectOf),
                ...notes,
                ...tables
                    .filter((table) => !leavingIds.has(table.id))
                    .map(rectOf),
            ];

            const positionById = new Map<string, { x: number; y: number }>();
            areas.forEach((area) => {
                const group = leaving.filter(
                    (table) => table.parentAreaId === area.id
                );
                const bounds = getBoundingRect(group.map(rectOf));
                if (!bounds) return;
                const { x, y } = findFreePosition(bounds, obstacles, 40);
                obstacles.push({ ...bounds, x, y });
                group.forEach((table) =>
                    positionById.set(table.id, {
                        x: table.x + x - bounds.x,
                        y: table.y + y - bounds.y,
                    })
                );
            });
            if (positionById.size === 0) return;

            updateTablesState(
                (current) =>
                    current.map((table) => {
                        const position = positionById.get(table.id);
                        return position
                            ? { id: table.id, parentAreaId: null, ...position }
                            : table;
                    }),
                { updateHistory: true }
            );
        },
        [tables, areas, notes, getNode, areaRectOf, updateTablesState]
    );

    const moveTablesToArea = useCallback(
        (tableIds: string[], areaId: string | null) => {
            if (areaId === null) {
                moveTablesOutOfAreas(tableIds);
                return;
            }
            const area = areas.find((a) => a.id === areaId);
            if (area) {
                arrangeIntoArea(area, areaRectOf(area), tableIds);
            }
        },
        [areas, arrangeIntoArea, areaRectOf, moveTablesOutOfAreas]
    );

    const moveTablesToNewArea = useCallback(
        (tableIds: string[]) => {
            const first = getNode(tableIds[0]);
            const usedNames = new Set(areas.map((a) => a.name));
            let number = areas.length + 1;
            while (usedNames.has(`Area ${number}`)) number++;
            const area: Area = {
                id: generateId(),
                name: `Area ${number}`,
                x: (first?.position.x ?? flowPosition.x) - 30,
                y: (first?.position.y ?? flowPosition.y) - 50,
                width: 300,
                height: 200,
                color: randomColor(),
            };
            // Added and filled in the same task: one undo step.
            void addDiagramElements({ areas: [area] });
            arrangeIntoArea(
                area,
                {
                    x: area.x,
                    y: area.y,
                    width: area.width,
                    height: area.height,
                },
                tableIds
            );
        },
        [areas, getNode, flowPosition, addDiagramElements, arrangeIntoArea]
    );

    const setColor = useCallback(
        (
            ids: { tableIds: string[]; areaIds: string[]; noteIds: string[] },
            color: string
        ) => {
            if (ids.tableIds.length > 0) {
                const tableIds = new Set(ids.tableIds);
                updateTablesState(
                    (current) =>
                        current.map((table) =>
                            tableIds.has(table.id) && table.color !== color
                                ? { id: table.id, color }
                                : table
                        ),
                    { updateHistory: true }
                );
            }
            ids.areaIds.forEach((id) => updateArea(id, { color }));
            ids.noteIds.forEach((id) => updateNote(id, { color }));
        },
        [updateTablesState, updateArea, updateNote]
    );

    const setExpanded = useCallback(
        (tableIds: string[], expanded: boolean) => {
            const ids = new Set(tableIds);
            updateTablesState(
                (current) =>
                    current.map((table) =>
                        ids.has(table.id) && !!table.expanded !== expanded
                            ? { id: table.id, expanded }
                            : table
                    ),
                { updateHistory: true }
            );
        },
        [updateTablesState]
    );

    const editTable = useCallback(
        (tableId: string) => setEditTableModeTable({ tableId }),
        [setEditTableModeTable]
    );

    const inspectTable = useCallback(
        (tableId: string) => inspect({ kind: 'table', id: tableId }),
        [inspect]
    );

    if (!isDesktop) {
        return <>{children}</>;
    }

    // ----- Menu pieces -----

    const clipboardItems = (
        <>
            <ContextMenuItem onSelect={() => void clipboard.copySelection()}>
                <Copy />
                {t('canvas_context_menu.copy')}
                <ContextMenuShortcut>
                    {shortcutLabel(KeyboardShortcutAction.COPY)}
                </ContextMenuShortcut>
            </ContextMenuItem>
            {!readonly ? (
                <>
                    <ContextMenuItem
                        onSelect={() => void clipboard.cutSelection()}
                    >
                        <Scissors />
                        {t('canvas_context_menu.cut')}
                        <ContextMenuShortcut>
                            {shortcutLabel(KeyboardShortcutAction.CUT)}
                        </ContextMenuShortcut>
                    </ContextMenuItem>
                    <ContextMenuItem
                        onSelect={() => void clipboard.duplicateSelection()}
                    >
                        <CopyPlus />
                        {t('canvas_context_menu.duplicate')}
                        <ContextMenuShortcut>
                            {shortcutLabel(KeyboardShortcutAction.DUPLICATE)}
                        </ContextMenuShortcut>
                    </ContextMenuItem>
                </>
            ) : null}
        </>
    );

    const deleteItem = readonly ? null : (
        <>
            <ContextMenuSeparator />
            <ContextMenuItem
                onSelect={() => void clipboard.deleteSelection()}
                className="text-danger focus:text-danger"
            >
                <Trash2 />
                {t('canvas_context_menu.delete')}
                <ContextMenuShortcut>
                    {shortcutLabel(KeyboardShortcutAction.DELETE)}
                </ContextMenuShortcut>
            </ContextMenuItem>
        </>
    );

    const colorSubmenu = (
        ids: { tableIds: string[]; areaIds: string[]; noteIds: string[] },
        current?: string
    ) =>
        readonly ? null : (
            <ContextMenuSub>
                <ContextMenuSubTrigger>
                    <Palette />
                    {t('canvas_context_menu.color')}
                </ContextMenuSubTrigger>
                <ContextMenuSubContent className="p-2">
                    <div
                        className="grid grid-cols-6 gap-1.5"
                        role="group"
                        aria-label={t('canvas_context_menu.color')}
                    >
                        {colorOptions.map((color, index) => (
                            <ContextMenuItem
                                key={color}
                                aria-label={t('color_picker.color', {
                                    number: index + 1,
                                })}
                                aria-current={current === color}
                                onSelect={() => setColor(ids, color)}
                                className="size-7 justify-center p-0 text-tag-foreground focus:text-tag-foreground focus:ring-2 focus:ring-ring focus:ring-offset-1 focus:ring-offset-popover"
                                style={{ backgroundColor: color }}
                            >
                                {current === color ? <Check /> : null}
                            </ContextMenuItem>
                        ))}
                    </div>
                </ContextMenuSubContent>
            </ContextMenuSub>
        );

    const moveToAreaSubmenu = (tableIds: string[]) =>
        readonly || tableIds.length === 0 ? null : (
            <ContextMenuSub>
                <ContextMenuSubTrigger>
                    <AreaIcon />
                    {t('table_node_context_menu.move_to_area')}
                </ContextMenuSubTrigger>
                <ContextMenuSubContent>
                    <ContextMenuItem
                        onSelect={() => moveTablesToNewArea(tableIds)}
                    >
                        <Plus />
                        {t('canvas_context_menu.new_area')}
                    </ContextMenuItem>
                    {tables.some(
                        (table) =>
                            tableIds.includes(table.id) && table.parentAreaId
                    ) ? (
                        <ContextMenuItem
                            onSelect={() => moveTablesToArea(tableIds, null)}
                        >
                            <Ungroup />
                            {t('table_node_context_menu.no_area')}
                        </ContextMenuItem>
                    ) : null}
                    {areas.length > 0 ? <ContextMenuSeparator /> : null}
                    {areas.map((area) => (
                        <ContextMenuItem
                            key={area.id}
                            onSelect={() => moveTablesToArea(tableIds, area.id)}
                        >
                            <span
                                className="mx-0.5 size-3 shrink-0 rounded-xs"
                                style={{ backgroundColor: area.color }}
                            />
                            <span className="max-w-52 truncate">
                                {area.name}
                            </span>
                        </ContextMenuItem>
                    ))}
                </ContextMenuSubContent>
            </ContextMenuSub>
        );

    const expandItems = (tableIds: string[]) => {
        if (readonly) return null;
        const collapsible = tables.filter(
            (table) =>
                tableIds.includes(table.id) &&
                table.fields.length > TABLE_MINIMIZED_FIELDS
        );
        if (collapsible.length === 0) return null;
        const ids = collapsible.map((table) => table.id);
        const anyCollapsed = collapsible.some((table) => !table.expanded);
        const anyExpanded = collapsible.some((table) => table.expanded);
        return (
            <>
                {anyCollapsed ? (
                    <ContextMenuItem onSelect={() => setExpanded(ids, true)}>
                        <ChevronsUpDown />
                        {t('canvas_context_menu.expand')}
                    </ContextMenuItem>
                ) : null}
                {anyExpanded ? (
                    <ContextMenuItem onSelect={() => setExpanded(ids, false)}>
                        <ChevronsDownUp />
                        {t('canvas_context_menu.collapse')}
                    </ContextMenuItem>
                ) : null}
            </>
        );
    };

    const renderPaneMenu = () => (
        <>
            {!readonly ? (
                <>
                    <ContextMenuItem onSelect={() => createTableHandler(false)}>
                        <TableIcon />
                        {t('canvas_context_menu.new_table')}
                    </ContextMenuItem>
                    {showDBViews ? (
                        <ContextMenuItem
                            onSelect={() => createTableHandler(true)}
                        >
                            <ViewIcon />
                            {t('canvas_context_menu.new_view')}
                        </ContextMenuItem>
                    ) : null}
                    <ContextMenuItem
                        onSelect={() => openCreateRelationshipDialog()}
                    >
                        <RelationshipIcon />
                        {t('canvas_context_menu.new_relationship')}
                    </ContextMenuItem>
                    <ContextMenuItem onSelect={createAreaHandler}>
                        <AreaIcon />
                        {t('canvas_context_menu.new_area')}
                    </ContextMenuItem>
                    <ContextMenuItem onSelect={createNoteHandler}>
                        <NoteIcon />
                        {t('canvas_context_menu.new_note')}
                    </ContextMenuItem>
                    <ContextMenuSeparator />
                    <ContextMenuItem
                        onSelect={() => void clipboard.pasteAt(flowPosition)}
                    >
                        <ClipboardPaste />
                        {t('canvas_context_menu.paste')}
                        <ContextMenuShortcut>
                            {shortcutLabel(KeyboardShortcutAction.PASTE)}
                        </ContextMenuShortcut>
                    </ContextMenuItem>
                </>
            ) : null}
            <ContextMenuItem onSelect={() => clipboard.selectAll()}>
                <BoxSelect />
                {t('canvas_context_menu.select_all')}
                <ContextMenuShortcut>
                    {shortcutLabel(KeyboardShortcutAction.SELECT_ALL)}
                </ContextMenuShortcut>
            </ContextMenuItem>
            {!readonly ? (
                <>
                    <ContextMenuSeparator />
                    <ContextMenuItem onSelect={importSqlDbmlHandler}>
                        <FileCode2 />
                        {t('canvas_context_menu.import_sql_dbml')}
                    </ContextMenuItem>
                    <ContextMenuItem onSelect={autoArrange}>
                        <LayoutGrid />
                        {t('toolbar.reorder_diagram')}
                    </ContextMenuItem>
                </>
            ) : null}
        </>
    );

    const renderTableMenu = (tableId: string) => {
        const table = tables.find((t) => t.id === tableId);
        if (!table) return renderPaneMenu();
        return (
            <>
                <MenuTitle
                    kind={table.isView ? 'view' : 'table'}
                    color={table.color}
                >
                    {table.name}
                </MenuTitle>
                {!readonly ? (
                    <>
                        <ContextMenuItem onSelect={() => editTable(table.id)}>
                            <Pencil />
                            {t('table_node_context_menu.edit_table')}
                        </ContextMenuItem>
                        <ContextMenuItem
                            onSelect={() => inspectTable(table.id)}
                        >
                            <SlidersHorizontal />
                            {t('canvas.open_in_side_panel')}
                        </ContextMenuItem>
                        {!table.isView ? (
                            <ContextMenuItem
                                onSelect={() =>
                                    startFloatingEdgeCreation({
                                        sourceNodeId: table.id,
                                    })
                                }
                            >
                                <RelationshipIcon />
                                {t('table_node_context_menu.add_relationship')}
                            </ContextMenuItem>
                        ) : null}
                        <ContextMenuSeparator />
                    </>
                ) : null}
                {clipboardItems}
                {!readonly ? <ContextMenuSeparator /> : null}
                {colorSubmenu(
                    { tableIds: [table.id], areaIds: [], noteIds: [] },
                    table.color
                )}
                {expandItems([table.id])}
                {moveToAreaSubmenu([table.id])}
                {deleteItem}
            </>
        );
    };

    const renderAreaMenu = (areaId: string) => {
        const area = areas.find((a) => a.id === areaId);
        if (!area) return renderPaneMenu();
        const hasTables = tables.some((t) => t.parentAreaId === area.id);
        return (
            <>
                <MenuTitle kind="area" color={area.color}>
                    {area.name}
                </MenuTitle>
                {!readonly ? (
                    <>
                        <ContextMenuItem
                            onSelect={() =>
                                canvasEvents.emit({
                                    action: 'edit_area_name',
                                    data: { areaId: area.id },
                                })
                            }
                        >
                            <Pencil />
                            {t('canvas.rename_area')}
                        </ContextMenuItem>
                        {hasTables ? (
                            <ContextMenuItem
                                onSelect={() =>
                                    arrangeIntoArea(area, areaRectOf(area), [])
                                }
                            >
                                <LayoutGrid />
                                {t('canvas_context_menu.arrange_area')}
                            </ContextMenuItem>
                        ) : null}
                        <ContextMenuSeparator />
                    </>
                ) : null}
                {clipboardItems}
                {!readonly ? <ContextMenuSeparator /> : null}
                {colorSubmenu(
                    { tableIds: [], areaIds: [area.id], noteIds: [] },
                    area.color
                )}
                {deleteItem}
            </>
        );
    };

    const renderNoteMenu = (noteId: string) => {
        const note = notes.find((n) => n.id === noteId);
        if (!note) return renderPaneMenu();
        return (
            <>
                {!readonly ? (
                    <>
                        <ContextMenuItem
                            onSelect={() =>
                                canvasEvents.emit({
                                    action: 'edit_note',
                                    data: { noteId: note.id },
                                })
                            }
                        >
                            <Pencil />
                            {t('canvas.edit_note')}
                        </ContextMenuItem>
                        <ContextMenuSeparator />
                    </>
                ) : null}
                {clipboardItems}
                {!readonly ? <ContextMenuSeparator /> : null}
                {colorSubmenu(
                    { tableIds: [], areaIds: [], noteIds: [note.id] },
                    note.color
                )}
                {deleteItem}
            </>
        );
    };

    const renderSelectionMenu = (
        selection: Extract<MenuTarget, { kind: 'selection' }>
    ) => {
        const count =
            selection.tableIds.length +
            selection.areaIds.length +
            selection.noteIds.length;
        return (
            <>
                <ContextMenuLabel>
                    {t('canvas_context_menu.selected_count', { count })}
                </ContextMenuLabel>
                {clipboardItems}
                {!readonly ? <ContextMenuSeparator /> : null}
                {colorSubmenu(selection)}
                {expandItems(selection.tableIds)}
                {moveToAreaSubmenu(selection.tableIds)}
                {deleteItem}
            </>
        );
    };

    const renderMenu = () => {
        switch (target.kind) {
            case 'table':
                return renderTableMenu(target.id);
            case 'area':
                return renderAreaMenu(target.id);
            case 'note':
                return renderNoteMenu(target.id);
            case 'selection':
                return renderSelectionMenu(target);
            default:
                return renderPaneMenu();
        }
    };

    return (
        <ContextMenu>
            <ContextMenuTrigger asChild>
                <div
                    className="size-full"
                    onContextMenuCapture={onContextMenuCapture}
                >
                    {children}
                </div>
            </ContextMenuTrigger>
            <ContextMenuContent className="min-w-56 [&_[role=menuitem]>svg]:size-4 [&_[role=menuitem]>svg]:opacity-70">
                {renderMenu()}
            </ContextMenuContent>
        </ContextMenu>
    );
};
