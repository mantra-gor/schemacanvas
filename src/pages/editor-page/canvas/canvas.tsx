import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import type {
    addEdge,
    NodePositionChange,
    OnEdgesChange,
    OnNodesChange,
    NodeTypes,
    EdgeTypes,
    OnBeforeDelete,
    SnapGrid,
} from '@xyflow/react';
import {
    ReactFlow,
    useEdgesState,
    useNodesState,
    MiniMap,
    useReactFlow,
    useKeyPress,
    SelectionMode,
    useNodesInitialized,
} from '@xyflow/react';
import type { TableNodeType } from './table-node/table-node';
import type { TableEdgeCounts } from './canvas-layout';
import { computeEdgeLayout } from './canvas-layout';
import {
    TABLE_RELATIONSHIP_SOURCE_HANDLE_ID_PREFIX,
    TABLE_RELATIONSHIP_TARGET_HANDLE_ID_PREFIX,
    TableNode,
} from './table-node/table-node';
import type { RelationshipEdgeType } from './relationship-edge/relationship-edge';
import { RelationshipEdge } from './relationship-edge/relationship-edge';
import { getOptionalRelationshipIds } from './relationship-edge/relationship-path';
import { useDiagram } from '@/hooks/use-diagram';
import {
    LEFT_HANDLE_ID_PREFIX,
    TARGET_ID_PREFIX,
} from './table-node/table-node-field';
import { useToast } from '@/components/toast/use-toast';
import { EyeOff, LoaderCircle, LocateFixed } from 'lucide-react';
import { useLayout } from '@/hooks/use-layout';
import type { InspectedObject } from '@/context/layout-context/layout-context';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from 'react-i18next';
import type { DBTable } from '@/lib/domain/db-table';
import { MIN_TABLE_SIZE } from '@/lib/domain/db-table';
import { useLocalConfig } from '@/hooks/use-local-config';
import { CanvasContextMenu } from './canvas-context-menu';
import { areFieldTypesCompatible } from '@/lib/data/data-types/data-types';
import { findOverlappingTables } from './canvas-utils';
import { transparentColor } from '@/lib/colors';
import { cn } from '@/lib/utils';
import type { DependencyEdgeType } from './dependency-edge/dependency-edge';
import { DependencyEdge } from './dependency-edge/dependency-edge';
import {
    BOTTOM_SOURCE_HANDLE_ID_PREFIX,
    TARGET_DEP_PREFIX,
    TOP_SOURCE_HANDLE_ID_PREFIX,
} from './table-node/table-node-dependency-indicator';
import { useCanvas } from '@/hooks/use-canvas';
import type { AreaNodeType } from './area-node/area-node';
import { AreaNode } from './area-node/area-node';
import type { Area } from '@/lib/domain/area';
import type { NoteNodeType } from './note-node/note-node';
import { NoteNode } from './note-node/note-node';
import type { Note } from '@/lib/domain/note';
import type { TempCursorNodeType } from './temp-cursor-node/temp-cursor-node';
import {
    TEMP_CURSOR_HANDLE_ID,
    TEMP_CURSOR_NODE_ID,
    TempCursorNode,
} from './temp-cursor-node/temp-cursor-node';
import type { TempFloatingEdgeType } from './temp-floating-edge/temp-floating-edge';
import {
    TEMP_FLOATING_EDGE_ID,
    TempFloatingEdge,
} from './temp-floating-edge/temp-floating-edge';
import type { CreateRelationshipNodeType } from './create-relationship-node/create-relationship-node';
import { CreateRelationshipNode } from './create-relationship-node/create-relationship-node';
import { ConnectionLine } from './connection-line/connection-line';
import { updateTablesParentAreas } from '@/lib/utils/area-utils';
import { CanvasNotice } from './overlays/canvas-notice';
import { StartCard } from './overlays/start-card';
import { Paper } from './paper';
import { GRID_STEP } from './paper-grid';
import { Dock } from './tools/dock';
import { StatusBar } from './tools/status-bar';
import { useIsLostInCanvas } from './hooks/use-is-lost-in-canvas';
import { useDiagramFilter } from '@/context/diagram-filter-context/use-diagram-filter';
import { filterTable } from '@/lib/domain/diagram-filter/filter';
import { defaultSchemas } from '@/lib/data/default-schemas';
import { useDiff } from '@/context/diff-context/use-diff';
import { useClickAway } from 'react-use';
import type { CanvasNodeContextValue } from './canvas-node-context';
import { canvasNodeContext, useStableCallback } from './canvas-node-context';
import { EditRelationshipPopover } from './relationship-edge/edit-relationship-popover';

const HIGHLIGHTED_EDGE_Z_INDEX = 1;
const DEFAULT_EDGE_Z_INDEX = 0;

export type EdgeType =
    | RelationshipEdgeType
    | DependencyEdgeType
    | TempFloatingEdgeType;

export type NodeType =
    | TableNodeType
    | AreaNodeType
    | NoteNodeType
    | TempCursorNodeType
    | CreateRelationshipNodeType;

type AddEdgeParams = Parameters<typeof addEdge<EdgeType>>[0];

const edgeTypes: EdgeTypes = {
    'relationship-edge': RelationshipEdge,
    'dependency-edge': DependencyEdge,
    'temp-floating-edge': TempFloatingEdge,
};

const inspectedKinds: Partial<Record<string, InspectedObject['kind']>> = {
    table: 'table',
    area: 'area',
    note: 'note',
    'relationship-edge': 'relationship',
    'dependency-edge': 'dependency',
};

const nodeTypes: NodeTypes = {
    table: TableNode,
    area: AreaNode,
    note: NoteNode,
    'temp-cursor': TempCursorNode,
    'create-relationship': CreateRelationshipNode,
};

// Outside of the component, because React Flow compares them by identity.
const proOptions = { hideAttribution: true };
const snapGrid: SnapGrid = [GRID_STEP, GRID_STEP];
const deleteKeyCode = ['Backspace', 'Delete'];
const multiSelectionKeyCode = ['Shift', 'Meta', 'Control'];

/** Covers what the canvas does not show at the moment. */
const minimapMaskColor = transparentColor('var(--color-muted-foreground)', 14);

const NO_IDS: string[] = [];
const EMPTY_SET: ReadonlySet<string> = new Set();

/** `right_rel_<id>`, `left_rel_<id>` or `target_rel_<number>_<id>` */
const getFieldIdOfHandle = (handleId: string | null | undefined) =>
    handleId?.replace(/^((left|right)_rel|target_rel_\d+)_/, '') ?? '';

const sameIds = (a: readonly string[], b: readonly string[]) =>
    a === b || (a.length === b.length && a.every((id, i) => id === b[i]));

const sameRecord = (a: Record<string, number>, b: Record<string, number>) => {
    const aKeys = Object.keys(a);
    return (
        aKeys.length === Object.keys(b).length &&
        aKeys.every((key) => a[key] === b[key])
    );
};

const sameCounts = (a?: TableEdgeCounts, b?: TableEdgeCounts) =>
    a === b ||
    (!!a &&
        !!b &&
        a.dependencyTargets === b.dependencyTargets &&
        sameRecord(a.source, b.source) &&
        sameRecord(a.target, b.target));

const shallowEqual = <T extends object>(a: T, b: T) => {
    const aKeys = Object.keys(a) as (keyof T)[];
    return (
        aKeys.length === Object.keys(b).length &&
        aKeys.every((key) => a[key] === b[key])
    );
};

/** Keeps a node's identity when nothing it shows changed. */
const reuseNode = <N extends NodeType>(
    prev: NodeType | undefined,
    next: N
): N => {
    if (!prev || prev.type !== next.type) {
        return next;
    }
    const position = prev.dragging ? prev.position : next.position;
    const selected = next.hidden ? false : prev.selected;
    if (
        prev.data &&
        shallowEqual(prev.data, next.data) &&
        prev.hidden === next.hidden &&
        prev.width === next.width &&
        prev.height === next.height &&
        prev.position.x === position.x &&
        prev.position.y === position.y &&
        prev.selected === selected
    ) {
        return prev as N;
    }
    // Spread the previous node to keep what React Flow measured.
    return { ...(prev as N), ...next, position, selected };
};

export interface CanvasProps {
    initialTables: DBTable[];
}

export const Canvas: React.FC<CanvasProps> = ({ initialTables }) => {
    const { getNode, getEdge, getZoom, setCenter } = useReactFlow();
    const { toast } = useToast();
    const { t } = useTranslation();
    const isLostInCanvas = useIsLostInCanvas();
    const {
        diagramId,
        tables,
        areas,
        notes,
        relationships,
        createRelationship,
        createDependency,
        updateTablesState,
        updateTable,
        removeDiagramElements,
        getField,
        databaseType,
        dependencies,
        readonly = false,
        updateArea,
        updateNote,
        highlightedCustomType,
    } = useDiagram();
    const { inspect, followSelection } = useLayout();
    const { effectiveTheme } = useTheme();
    const {
        scrollAction,
        showDBViews,
        showMiniMapOnCanvas,
        showCardinality,
        showFieldAttributes,
    } = useLocalConfig();
    const { isMd: isDesktop } = useBreakpoint('md');
    const [highlightOverlappingTables, setHighlightOverlappingTables] =
        useState(false);
    const {
        showAll,
        setEditTableModeTable,
        tempFloatingEdge,
        endFloatingEdgeCreation,
        hoveringTableId,
        hideCreateRelationshipNode,
        openRelationshipPopover,
        closeRelationshipPopover,
        editRelationshipPopover,
        pendingSelectionRef,
        pendingSelectionVersion,
        events: canvasEvents,
    } = useCanvas();
    const {
        filter,
        loading: filterLoading,
        hasActiveFilter,
        resetFilter,
    } = useDiagramFilter();
    const { checkIfNewTable, hasDiff } = useDiff();

    const [nodes, setNodes, onNodesChange] = useNodesState<NodeType>([]);
    const [edges, setEdges, onEdgesChange] = useEdgesState<EdgeType>([]);

    const [snapToGridEnabled, setSnapToGridEnabled] = useState(false);
    const toggleSnapToGrid = useCallback(
        () => setSnapToGridEnabled((enabled) => !enabled),
        []
    );
    const [cursorPosition, setCursorPosition] = useState<{
        x: number;
        y: number;
    } | null>(null);

    // ----- Context for nodes and edges (stable callbacks) -----

    const enterEditTableMode = useStableCallback(
        (tableId: string, fieldId?: string) => {
            if (readonly) return;
            setEditTableModeTable({ tableId, fieldId });
        }
    );
    const inspectTable = useStableCallback((tableId: string) =>
        inspect({ kind: 'table', id: tableId })
    );
    const inspectDependency = useStableCallback((dependencyId: string) =>
        inspect({ kind: 'dependency', id: dependencyId })
    );
    const updateTableStable = useStableCallback(
        (id: string, table: Partial<DBTable>) => {
            updateTable(id, table);
        }
    );
    const openRelationshipPopoverStable = useStableCallback(
        openRelationshipPopover
    );

    const nodeContextValue = useMemo<CanvasNodeContextValue>(
        () => ({
            readonly,
            databaseType,
            showFieldAttributes,
            showCardinality,
            highlightedCustomTypeName: highlightedCustomType?.name,
            hasDiff,
            updateTable: updateTableStable,
            enterEditTableMode,
            inspectTable,
            openRelationshipPopover: openRelationshipPopoverStable,
            inspectDependency,
        }),
        [
            readonly,
            databaseType,
            showFieldAttributes,
            showCardinality,
            highlightedCustomType?.name,
            hasDiff,
            updateTableStable,
            enterEditTableMode,
            inspectTable,
            openRelationshipPopoverStable,
            inspectDependency,
        ]
    );

    // ----- Derived diagram state -----

    const hiddenTableIds = useMemo(() => {
        const hidden = new Set<string>();
        const defaultSchema = defaultSchemas[databaseType];
        for (const table of tables) {
            if (hasDiff && checkIfNewTable({ tableId: table.id })) {
                continue;
            }
            if (
                filterLoading ||
                (!showDBViews && table.isView) ||
                !filterTable({
                    table: { id: table.id, schema: table.schema },
                    filter,
                    options: { defaultSchema },
                })
            ) {
                hidden.add(table.id);
            }
        }
        return hidden;
    }, [
        tables,
        filter,
        filterLoading,
        showDBViews,
        databaseType,
        hasDiff,
        checkIfNewTable,
    ]);

    const overlapGraph = useMemo(
        () =>
            findOverlappingTables({
                tables: tables.filter((table) => !hiddenTableIds.has(table.id)),
            }),
        [tables, hiddenTableIds]
    );

    const edgeLayout = useMemo(
        () => computeEdgeLayout(relationships, dependencies),
        [relationships, dependencies]
    );

    // Selection as strings, so that dragging (which changes nodes every
    // frame) does not invalidate what depends on it.
    const selectedNodeKey = useMemo(
        () =>
            nodes
                .filter((node) => node.selected)
                .map((node) => node.id)
                .join(','),
        [nodes]
    );
    const selectedEdgeKey = useMemo(
        () =>
            edges
                .filter((edge) => edge.selected)
                .map((edge) => edge.id)
                .join(','),
        [edges]
    );

    // The inspector shows what is selected here, if it is one thing.
    useEffect(() => {
        const ids = [selectedNodeKey, selectedEdgeKey]
            .filter((key) => key !== '')
            .flatMap((key) => key.split(','));
        const kind =
            ids.length === 1
                ? inspectedKinds[
                      (getNode(ids[0]) ?? getEdge(ids[0]))?.type ?? ''
                  ]
                : undefined;
        followSelection(kind ? { kind, id: ids[0] } : undefined);
    }, [selectedNodeKey, selectedEdgeKey, getNode, getEdge, followSelection]);

    const highlightedRelationshipIds = useMemo(() => {
        const selectedNodes = new Set(
            selectedNodeKey ? selectedNodeKey.split(',') : []
        );
        const selectedEdges = new Set(
            selectedEdgeKey ? selectedEdgeKey.split(',') : []
        );
        if (selectedNodes.size === 0 && selectedEdges.size === 0) {
            return EMPTY_SET;
        }
        const groups = new Set<string>();
        for (const rel of relationships) {
            if (selectedEdges.has(rel.id)) {
                groups.add(edgeLayout.groupKeyById.get(rel.id) ?? rel.id);
            }
        }
        const highlighted = new Set<string>();
        for (const rel of relationships) {
            if (
                selectedNodes.has(rel.sourceTableId) ||
                selectedNodes.has(rel.targetTableId) ||
                groups.has(edgeLayout.groupKeyById.get(rel.id) ?? rel.id)
            ) {
                highlighted.add(rel.id);
            }
        }
        for (const dep of dependencies) {
            if (
                selectedEdges.has(dep.id) ||
                selectedNodes.has(dep.tableId) ||
                selectedNodes.has(dep.dependentTableId)
            ) {
                highlighted.add(dep.id);
            }
        }
        return highlighted;
    }, [
        selectedNodeKey,
        selectedEdgeKey,
        relationships,
        dependencies,
        edgeLayout,
    ]);

    const highlightedFieldsByTable = useMemo(() => {
        const byTable = new Map<string, string[]>();
        const add = (tableId: string, fieldId: string) => {
            const list = byTable.get(tableId);
            if (list) {
                if (!list.includes(fieldId)) list.push(fieldId);
            } else {
                byTable.set(tableId, [fieldId]);
            }
        };
        if (highlightedRelationshipIds.size === 0) return byTable;
        for (const rel of relationships) {
            if (highlightedRelationshipIds.has(rel.id)) {
                add(rel.sourceTableId, rel.sourceFieldId);
                add(rel.targetTableId, rel.targetFieldId);
            }
        }
        return byTable;
    }, [highlightedRelationshipIds, relationships]);

    // ----- Nodes -----

    const creatingSourceNodeId = tempFloatingEdge?.sourceNodeId;

    useEffect(() => {
        setNodes((prevNodes) => {
            const prevById = new Map(prevNodes.map((node) => [node.id, node]));
            const tablesByArea = new Map<string, DBTable[]>();
            for (const table of tables) {
                if (!table.parentAreaId) continue;
                const list = tablesByArea.get(table.parentAreaId);
                if (list) list.push(table);
                else tablesByArea.set(table.parentAreaId, [table]);
            }

            let changed = prevNodes.length === 0;
            const track = <N extends NodeType>(next: N): N => {
                const prev = prevById.get(next.id);
                const node = reuseNode(prev, next);
                if (node !== prev) changed = true;
                return node;
            };

            const tableNodes = tables.map((table) => {
                const prev = prevById.get(table.id) as
                    | TableNodeType
                    | undefined;
                const prevData = prev?.type === 'table' ? prev.data : undefined;

                let edgeCounts = edgeLayout.countsByTable.get(table.id);
                if (sameCounts(prevData?.edgeCounts, edgeCounts)) {
                    edgeCounts = prevData?.edgeCounts;
                }
                let highlightedFieldIds =
                    highlightedFieldsByTable.get(table.id) ?? NO_IDS;
                if (
                    prevData?.highlightedFieldIds &&
                    sameIds(prevData.highlightedFieldIds, highlightedFieldIds)
                ) {
                    highlightedFieldIds = prevData.highlightedFieldIds;
                }
                let foreignKeyFieldIds =
                    edgeLayout.foreignKeyFieldsByTable.get(table.id) ?? NO_IDS;
                if (
                    prevData?.foreignKeyFieldIds &&
                    sameIds(prevData.foreignKeyFieldIds, foreignKeyFieldIds)
                ) {
                    foreignKeyFieldIds = prevData.foreignKeyFieldIds;
                }

                const node: TableNodeType = {
                    id: table.id,
                    type: 'table',
                    position: { x: table.x, y: table.y },
                    data: {
                        table,
                        isOverlapping: overlapGraph.graph.has(table.id),
                        highlightOverlappingTables,
                        hasHighlightedCustomType: highlightedCustomType
                            ? table.fields.some(
                                  (field) =>
                                      field.type.name ===
                                      highlightedCustomType.name
                              )
                            : false,
                        // The source counts too: a table may reference itself.
                        isRelationshipCreatingTarget: !!creatingSourceNodeId,
                        edgeCounts,
                        highlightedFieldIds,
                        foreignKeyFieldIds,
                    },
                    width: table.width ?? MIN_TABLE_SIZE,
                    hidden: hiddenTableIds.has(table.id),
                };
                return track(node);
            });

            const areaNodes = areas.map((area) => {
                const inArea = tablesByArea.get(area.id) ?? [];
                const hasVisibleTable =
                    inArea.length === 0 ||
                    inArea.some((table) => !hiddenTableIds.has(table.id));
                const node: AreaNodeType = {
                    id: area.id,
                    type: 'area',
                    position: { x: area.x, y: area.y },
                    data: { area },
                    width: area.width,
                    height: area.height,
                    zIndex: -10,
                    style: { zIndex: -10 },
                    hidden: !hasVisibleTable || filterLoading,
                };
                return track(node);
            });

            const noteNodes = notes.map((note) => {
                const node: NoteNodeType = {
                    id: note.id,
                    type: 'note',
                    position: { x: note.x, y: note.y },
                    data: { note },
                    width: note.width,
                    height: note.height,
                    zIndex: 50,
                    style: { zIndex: 50 },
                };
                return track(node);
            });

            const tempNodes = prevNodes.filter(
                (node) =>
                    node.type === 'temp-cursor' ||
                    node.type === 'create-relationship'
            );

            const next = [
                ...tableNodes,
                ...areaNodes,
                ...noteNodes,
                ...tempNodes,
            ];
            if (!changed && next.length === prevNodes.length) {
                return prevNodes;
            }
            return next;
        });
    }, [
        tables,
        areas,
        notes,
        setNodes,
        hiddenTableIds,
        overlapGraph,
        edgeLayout,
        highlightedFieldsByTable,
        highlightOverlappingTables,
        highlightedCustomType,
        creatingSourceNodeId,
        filterLoading,
    ]);

    // ----- Edges -----

    // A string for the same reason as the selection above: tables change
    // when they are moved, but that does not concern their relationships.
    const optionalRelationshipKey = useMemo(
        () => getOptionalRelationshipIds(relationships, tables).join(','),
        [relationships, tables]
    );

    useEffect(() => {
        setEdges((prevEdges) => {
            const prevById = new Map(prevEdges.map((edge) => [edge.id, edge]));
            const optionalIds = new Set(optionalRelationshipKey.split(','));
            let changed = false;

            const reuse = <E extends RelationshipEdgeType | DependencyEdgeType>(
                next: E
            ): E => {
                const prev = prevById.get(next.id) as E | undefined;
                if (
                    prev &&
                    prev.type === next.type &&
                    prev.source === next.source &&
                    prev.target === next.target &&
                    prev.sourceHandle === next.sourceHandle &&
                    prev.targetHandle === next.targetHandle &&
                    prev.hidden === next.hidden &&
                    prev.zIndex === next.zIndex &&
                    prev.data &&
                    next.data &&
                    shallowEqual(prev.data, next.data)
                ) {
                    return prev;
                }
                changed = true;
                return { ...next, selected: prev?.selected ?? false };
            };

            const relationshipEdges = relationships.map((relationship) => {
                const highlighted = highlightedRelationshipIds.has(
                    relationship.id
                );
                return reuse<RelationshipEdgeType>({
                    id: relationship.id,
                    source: relationship.sourceTableId,
                    target: relationship.targetTableId,
                    sourceHandle: `${LEFT_HANDLE_ID_PREFIX}${relationship.sourceFieldId}`,
                    targetHandle: `${TARGET_ID_PREFIX}${edgeLayout.targetHandleIndex.get(relationship.id) ?? 0}_${relationship.targetFieldId}`,
                    type: 'relationship-edge',
                    data: {
                        relationship,
                        highlighted,
                        isOptional: optionalIds.has(relationship.id),
                        pairIndex: edgeLayout.pairIndex.get(relationship.id),
                    },
                    zIndex: highlighted
                        ? HIGHLIGHTED_EDGE_Z_INDEX
                        : DEFAULT_EDGE_Z_INDEX,
                });
            });

            const dependencyEdges = dependencies.map((dep) => {
                const highlighted = highlightedRelationshipIds.has(dep.id);
                return reuse<DependencyEdgeType>({
                    id: dep.id,
                    source: dep.dependentTableId,
                    target: dep.tableId,
                    sourceHandle: `${TOP_SOURCE_HANDLE_ID_PREFIX}${dep.dependentTableId}`,
                    targetHandle: `${TARGET_DEP_PREFIX}${edgeLayout.dependencyHandleIndex.get(dep.id) ?? 0}_${dep.tableId}`,
                    type: 'dependency-edge',
                    data: {
                        dependency: dep,
                        highlighted,
                        pairIndex: edgeLayout.pairIndex.get(dep.id),
                    },
                    hidden: !showDBViews,
                    zIndex: highlighted
                        ? HIGHLIGHTED_EDGE_Z_INDEX
                        : DEFAULT_EDGE_Z_INDEX,
                });
            });

            const next = [...relationshipEdges, ...dependencyEdges];
            if (!changed && next.length === prevEdges.length) {
                return prevEdges;
            }
            return next;
        });
    }, [
        relationships,
        dependencies,
        setEdges,
        showDBViews,
        edgeLayout,
        highlightedRelationshipIds,
        optionalRelationshipKey,
    ]);

    // ----- Selection requested by paste / duplicate -----

    useEffect(() => {
        const requested = pendingSelectionRef.current;
        if (!requested) return;
        const present = nodes.filter((node) => requested.has(node.id));
        if (present.length < requested.size) return;
        pendingSelectionRef.current = null;
        setNodes((nds) =>
            nds.map((node) => {
                const selected = requested.has(node.id) && !node.hidden;
                return node.selected === selected
                    ? node
                    : { ...node, selected };
            })
        );
        setEdges((eds) =>
            eds.map((edge) =>
                edge.selected ? { ...edge, selected: false } : edge
            )
        );
    }, [
        nodes,
        pendingSelectionVersion,
        pendingSelectionRef,
        setNodes,
        setEdges,
    ]);

    // ----- Fit view on load and after filter changes -----

    const nodesInitialized = useNodesInitialized();
    const needsInitialFitRef = useRef(true);
    useEffect(() => {
        needsInitialFitRef.current = true;
    }, [initialTables]);
    useEffect(() => {
        // Tables stay hidden until the stored filter has loaded.
        if (!needsInitialFitRef.current || !nodesInitialized || filterLoading)
            return;
        const firstId = initialTables[0]?.id;
        if (firstId && !nodes.some((node) => node.id === firstId)) return;
        if (nodes.length > 0 && nodes.every((node) => node.hidden)) return;
        needsInitialFitRef.current = false;
        showAll({ duration: 200 });
    }, [nodesInitialized, nodes, initialTables, showAll, filterLoading]);

    const filterViewKey = `${JSON.stringify(filter ?? null)}|${showDBViews}`;
    const filterViewKeyRef = useRef(filterViewKey);
    const filterFitTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
    // A view that was moved in the meantime stays where it is.
    const cancelFilterFit = useCallback(
        () => clearTimeout(filterFitTimeoutRef.current),
        []
    );
    useEffect(() => {
        if (filterViewKeyRef.current === filterViewKey) return;
        filterViewKeyRef.current = filterViewKey;
        filterFitTimeoutRef.current = setTimeout(showAll, 500);
        return cancelFilterFit;
    }, [filterViewKey, showAll, cancelFilterFit]);

    // ----- Area membership after moves (not part of the undo history) -----

    useEffect(() => {
        const timeout = setTimeout(() => {
            const visibleTables = tables.filter(
                (table) => !hiddenTableIds.has(table.id)
            );
            const visibleAreas = filterLoading ? [] : areas;
            const updated = updateTablesParentAreas(
                visibleTables,
                visibleAreas
            );
            const changes = new Map<string, string | null>();
            updated.forEach((newTable, index) => {
                const oldTable = visibleTables[index];
                if (
                    oldTable &&
                    (newTable.parentAreaId ?? null) !==
                        (oldTable.parentAreaId ?? null)
                ) {
                    changes.set(newTable.id, newTable.parentAreaId ?? null);
                }
            });
            if (changes.size === 0) return;
            updateTablesState(
                (current) =>
                    current.map((table) =>
                        changes.has(table.id)
                            ? {
                                  id: table.id,
                                  parentAreaId: changes.get(table.id) ?? null,
                              }
                            : table
                    ),
                { updateHistory: false }
            );
        }, 300);
        return () => clearTimeout(timeout);
    }, [tables, areas, hiddenTableIds, filterLoading, updateTablesState]);

    // ----- Connections -----

    const onConnectHandler = useCallback(
        async (params: AddEdgeParams) => {
            if (
                params.sourceHandle?.startsWith?.(
                    TOP_SOURCE_HANDLE_ID_PREFIX
                ) ||
                params.sourceHandle?.startsWith?.(
                    BOTTOM_SOURCE_HANDLE_ID_PREFIX
                )
            ) {
                if (params.source === params.target) return;
                createDependency({
                    tableId: params.target,
                    dependentTableId: params.source,
                });
                return;
            }

            const sourceTableId = params.source;
            const targetTableId = params.target;
            const sourceFieldId = getFieldIdOfHandle(params.sourceHandle);
            const targetFieldId = getFieldIdOfHandle(params.targetHandle);
            if (
                sourceTableId === targetTableId &&
                sourceFieldId === targetFieldId
            ) {
                return;
            }
            const sourceField = getField(sourceTableId, sourceFieldId);
            const targetField = getField(targetTableId, targetFieldId);

            if (!sourceField || !targetField) {
                return;
            }

            if (
                !areFieldTypesCompatible(
                    sourceField.type,
                    targetField.type,
                    databaseType
                )
            ) {
                toast({
                    title: t('canvas.incompatible_types_title'),
                    variant: 'destructive',
                    description: t('canvas.incompatible_types_description'),
                });
                return;
            }

            createRelationship({
                sourceTableId,
                targetTableId,
                sourceFieldId,
                targetFieldId,
            });
        },
        [createRelationship, createDependency, getField, toast, databaseType, t]
    );

    // ----- Deleting (one undo step for the whole selection) -----

    const onBeforeDelete: OnBeforeDelete<NodeType, EdgeType> = useCallback(
        async ({ nodes: nodesToDelete, edges: edgesToDelete }) => {
            if (readonly) return false;
            if (document.querySelector('[role="dialog"][data-state="open"]')) {
                return false;
            }
            const tableIds: string[] = [];
            const areaIds: string[] = [];
            const noteIds: string[] = [];
            for (const node of nodesToDelete) {
                if (node.hidden) continue;
                if (node.type === 'table') tableIds.push(node.id);
                else if (node.type === 'area') areaIds.push(node.id);
                else if (node.type === 'note') noteIds.push(node.id);
            }
            const relationshipIds: string[] = [];
            const dependencyIds: string[] = [];
            for (const edge of edgesToDelete) {
                if (edge.type === 'relationship-edge') {
                    relationshipIds.push(edge.id);
                } else if (edge.type === 'dependency-edge') {
                    dependencyIds.push(edge.id);
                }
            }
            if (
                tableIds.length +
                    areaIds.length +
                    noteIds.length +
                    relationshipIds.length +
                    dependencyIds.length >
                0
            ) {
                closeRelationshipPopover();
                void removeDiagramElements({
                    tableIds,
                    areaIds,
                    noteIds,
                    relationshipIds,
                    dependencyIds,
                });
            }
            // The diagram state removes the elements; React Flow must not.
            return false;
        },
        [readonly, removeDiagramElements, closeRelationshipPopover]
    );

    const onEdgesChangeHandler: OnEdgesChange<EdgeType> = useCallback(
        (changes) =>
            onEdgesChange(changes.filter((change) => change.type !== 'remove')),
        [onEdgesChange]
    );

    // ----- Moving and resizing -----

    const latestRef = useRef({ tables, areas });
    useEffect(() => {
        latestRef.current = { tables, areas };
    }, [tables, areas]);

    const onNodesChangeHandler: OnNodesChange<NodeType> = useCallback(
        (changes) => {
            const { tables: currentTables, areas: currentAreas } =
                latestRef.current;
            let changesToApply = changes.filter(
                (change) => change.type !== 'remove'
            );

            const areaById = new Map(currentAreas.map((a) => [a.id, a]));
            const typeOf = (id: string) => getNode(id)?.type;

            // Children follow an area while it is dragged (display only).
            const draggedAreas = changesToApply.filter(
                (change): change is NodePositionChange =>
                    change.type === 'position' &&
                    !!change.dragging &&
                    !!change.position &&
                    areaById.has(change.id)
            );
            if (draggedAreas.length > 0) {
                const extra: NodePositionChange[] = [];
                for (const change of draggedAreas) {
                    const area = areaById.get(change.id)!;
                    const dx = change.position!.x - area.x;
                    const dy = change.position!.y - area.y;
                    for (const table of currentTables) {
                        if (table.parentAreaId === change.id) {
                            extra.push({
                                id: table.id,
                                type: 'position',
                                position: { x: table.x + dx, y: table.y + dy },
                                dragging: true,
                            });
                        }
                    }
                }
                changesToApply = [...changesToApply, ...extra];
            }

            const tableMoves = new Map<string, { x: number; y: number }>();
            const tableWidths = new Map<string, number>();
            const areaUpdates = new Map<string, Partial<Area>>();
            const noteUpdates = new Map<string, Partial<Note>>();
            const isValidPosition = (p?: { x: number; y: number }) =>
                !!p && !isNaN(p.x) && !isNaN(p.y);

            for (const change of changesToApply) {
                if (
                    change.type === 'position' &&
                    !change.dragging &&
                    isValidPosition(change.position)
                ) {
                    const type = typeOf(change.id);
                    const position = change.position!;
                    if (type === 'table') {
                        tableMoves.set(change.id, position);
                    } else if (type === 'area') {
                        areaUpdates.set(change.id, {
                            ...areaUpdates.get(change.id),
                            x: position.x,
                            y: position.y,
                        });
                    } else if (type === 'note') {
                        noteUpdates.set(change.id, {
                            ...noteUpdates.get(change.id),
                            x: position.x,
                            y: position.y,
                        });
                    }
                } else if (
                    change.type === 'dimensions' &&
                    change.resizing === false &&
                    change.dimensions
                ) {
                    const type = typeOf(change.id);
                    const { width, height } = change.dimensions;
                    if (type === 'table') {
                        tableWidths.set(change.id, width);
                    } else if (type === 'area') {
                        areaUpdates.set(change.id, {
                            ...areaUpdates.get(change.id),
                            width,
                            height,
                        });
                    } else if (type === 'note') {
                        noteUpdates.set(change.id, {
                            ...noteUpdates.get(change.id),
                            width,
                            height,
                        });
                    }
                }
            }

            // Moving an area moves its tables by the same distance.
            for (const [areaId, update] of areaUpdates) {
                const area = areaById.get(areaId);
                if (!area || update.x === undefined || update.y === undefined)
                    continue;
                if (update.width !== undefined) continue;
                const dx = update.x - area.x;
                const dy = update.y - area.y;
                if (dx === 0 && dy === 0) continue;
                for (const table of currentTables) {
                    if (
                        table.parentAreaId === areaId &&
                        !tableMoves.has(table.id)
                    ) {
                        tableMoves.set(table.id, {
                            x: table.x + dx,
                            y: table.y + dy,
                        });
                    }
                }
            }

            // All writes start in this task, so they form one undo step.
            if (tableMoves.size > 0 || tableWidths.size > 0) {
                updateTablesState(
                    (current) =>
                        current.map((table) => {
                            const move = tableMoves.get(table.id);
                            const width = tableWidths.get(table.id);
                            if (!move && width === undefined) return table;
                            return {
                                id: table.id,
                                ...(move ?? {}),
                                ...(width !== undefined ? { width } : {}),
                            };
                        }),
                    { updateHistory: true }
                );
            }
            for (const [id, update] of areaUpdates) {
                updateArea(id, update);
            }
            for (const [id, update] of noteUpdates) {
                updateNote(id, update);
            }

            onNodesChange(changesToApply);
        },
        [onNodesChange, updateTablesState, updateArea, updateNote, getNode]
    );

    // ----- Overlay state -----

    const allTablesHiddenByFilter = useMemo(() => {
        if (!hasActiveFilter || tables.length === 0 || filterLoading) {
            return false;
        }
        const defaultSchema = defaultSchemas[databaseType];
        return !tables.some((table) =>
            filterTable({
                table: { id: table.id, schema: table.schema },
                filter,
                options: { defaultSchema },
            })
        );
    }, [hasActiveFilter, tables, filter, databaseType, filterLoading]);

    const isLoadingDOM =
        !nodesInitialized &&
        tables.some((table) => !hiddenTableIds.has(table.id));

    const pulseOverlappingTables = useCallback(() => {
        setHighlightOverlappingTables(true);
        // As long as animate-pulse-twice takes
        setTimeout(() => setHighlightOverlappingTables(false), 1200);
    }, []);

    const containerRef = useRef<HTMLDivElement>(null);
    const exitEditTableMode = useCallback(
        () => setEditTableModeTable(null),
        [setEditTableModeTable]
    );
    useClickAway(containerRef, exitEditTableMode);
    useClickAway(containerRef, hideCreateRelationshipNode);

    const shiftPressed = useKeyPress('Shift');

    // ----- Floating edge (relationship created from the menu) -----

    const { screenToFlowPosition } = useReactFlow();
    const rafIdRef = useRef<number>();
    const handleMouseMove = useCallback(
        (event: React.MouseEvent) => {
            if (!tempFloatingEdge || rafIdRef.current) {
                return;
            }
            const { clientX, clientY } = event;
            rafIdRef.current = requestAnimationFrame(() => {
                setCursorPosition(
                    screenToFlowPosition({ x: clientX, y: clientY })
                );
                rafIdRef.current = undefined;
            });
        },
        [tempFloatingEdge, screenToFlowPosition]
    );

    useEffect(() => {
        return () => {
            if (rafIdRef.current) {
                cancelAnimationFrame(rafIdRef.current);
            }
        };
    }, []);

    useEffect(() => {
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                if (tempFloatingEdge) {
                    endFloatingEdgeCreation();
                    setCursorPosition(null);
                }
                hideCreateRelationshipNode();
                exitEditTableMode();
                closeRelationshipPopover();
            }
        };
        document.addEventListener('keydown', handleEscape);
        return () => document.removeEventListener('keydown', handleEscape);
    }, [
        tempFloatingEdge,
        endFloatingEdgeCreation,
        hideCreateRelationshipNode,
        closeRelationshipPopover,
        exitEditTableMode,
    ]);

    const nodesWithCursor = useMemo(() => {
        if (!tempFloatingEdge || !cursorPosition) {
            return nodes;
        }

        const tempNode: TempCursorNodeType = {
            id: TEMP_CURSOR_NODE_ID,
            type: 'temp-cursor',
            position: cursorPosition,
            data: {},
            draggable: false,
            selectable: false,
            // It is new after every move, and there is nothing to measure
            measured: { width: 1, height: 1 },
        };

        return [...nodes, tempNode];
    }, [nodes, tempFloatingEdge, cursorPosition]);

    const edgesWithFloating = useMemo(() => {
        if (!tempFloatingEdge || !cursorPosition) return edges;

        let target = TEMP_CURSOR_NODE_ID;
        let targetHandle: string | undefined = TEMP_CURSOR_HANDLE_ID;

        if (tempFloatingEdge.targetNodeId) {
            target = tempFloatingEdge.targetNodeId;
            targetHandle = `${TABLE_RELATIONSHIP_TARGET_HANDLE_ID_PREFIX}${tempFloatingEdge.targetNodeId}`;
        } else if (hoveringTableId) {
            target = hoveringTableId;
            targetHandle = `${TABLE_RELATIONSHIP_TARGET_HANDLE_ID_PREFIX}${hoveringTableId}`;
        }

        const tempEdge: TempFloatingEdgeType = {
            id: TEMP_FLOATING_EDGE_ID,
            source: tempFloatingEdge.sourceNodeId,
            sourceHandle: `${TABLE_RELATIONSHIP_SOURCE_HANDLE_ID_PREFIX}${tempFloatingEdge.sourceNodeId}`,
            target,
            targetHandle,
            type: 'temp-floating-edge',
        };

        return [...edges, tempEdge];
    }, [edges, tempFloatingEdge, cursorPosition, hoveringTableId]);

    const onPaneClickHandler = useCallback(
        (event: React.MouseEvent<Element, MouseEvent>) => {
            if (tempFloatingEdge) {
                endFloatingEdgeCreation();
                setCursorPosition(null);
            }
            hideCreateRelationshipNode();
            exitEditTableMode();
            closeRelationshipPopover();

            canvasEvents.emit({
                action: 'pan_click',
                data: {
                    x: event.clientX,
                    y: event.clientY,
                },
            });
        },
        [
            canvasEvents,
            tempFloatingEdge,
            exitEditTableMode,
            endFloatingEdgeCreation,
            hideCreateRelationshipNode,
            closeRelationshipPopover,
        ]
    );

    const minimapNodeColor = useCallback((node: NodeType) => {
        switch (node.type) {
            case 'table':
                return node.data.table.color;
            case 'area':
                return transparentColor(node.data.area.color, 30);
            case 'note':
                return node.data.note.color;
            default:
                return 'transparent';
        }
    }, []);

    const popoverRelationship = useMemo(
        () =>
            editRelationshipPopover
                ? relationships.find(
                      (rel) => rel.id === editRelationshipPopover.relationshipId
                  )
                : undefined,
        [editRelationshipPopover, relationships]
    );

    const centerOnMinimapClick = useCallback(
        (_event: React.MouseEvent, { x, y }: { x: number; y: number }) =>
            setCenter(x, y, { zoom: getZoom(), duration: 300 }),
        [setCenter, getZoom]
    );

    const isEmpty =
        diagramId !== '' &&
        tables.length === 0 &&
        areas.length === 0 &&
        notes.length === 0;

    const renderOverlay = () => {
        if (isLoadingDOM) {
            return (
                <CanvasNotice
                    icon={<LoaderCircle className="animate-spin" />}
                    text={t('loading_diagram')}
                />
            );
        }
        if (isEmpty) {
            return readonly ? null : <StartCard />;
        }
        if (allTablesHiddenByFilter) {
            return (
                <CanvasNotice
                    icon={<EyeOff />}
                    text={t('canvas.all_tables_hidden')}
                    action={{
                        label: t('canvas.show_all_tables'),
                        onClick: () => resetFilter(),
                    }}
                    isCentered
                />
            );
        }
        if (isLostInCanvas) {
            return (
                <CanvasNotice
                    icon={<LocateFixed />}
                    text={t('canvas.out_of_view')}
                    action={{
                        label: t('canvas.show_all_tables'),
                        onClick: () => showAll(),
                    }}
                />
            );
        }
        return null;
    };

    return (
        <canvasNodeContext.Provider value={nodeContextValue}>
            <div ref={containerRef} className="flex h-full flex-col">
                <div className="relative min-h-0 flex-1">
                    <CanvasContextMenu>
                        <div
                            id="canvas"
                            className="size-full"
                            onMouseMove={handleMouseMove}
                        >
                            <ReactFlow
                                onlyRenderVisibleElements
                                colorMode={effectiveTheme}
                                className={cn('nodes-animated', {
                                    'canvas-cursor-multi-select': shiftPressed,
                                    'canvas-cursor-default': !shiftPressed,
                                })}
                                nodes={nodesWithCursor}
                                edges={edgesWithFloating}
                                onNodesChange={onNodesChangeHandler}
                                onEdgesChange={onEdgesChangeHandler}
                                onBeforeDelete={onBeforeDelete}
                                onMoveStart={cancelFilterFit}
                                nodesDraggable={!readonly}
                                maxZoom={5}
                                minZoom={0.1}
                                onConnect={onConnectHandler}
                                proOptions={proOptions}
                                fitView={false}
                                nodeTypes={nodeTypes}
                                edgeTypes={edgeTypes}
                                panOnScroll={scrollAction === 'pan'}
                                snapToGrid={shiftPressed || snapToGridEnabled}
                                snapGrid={snapGrid}
                                selectionMode={SelectionMode.Full}
                                onPaneClick={onPaneClickHandler}
                                connectionLineComponent={ConnectionLine}
                                deleteKeyCode={deleteKeyCode}
                                multiSelectionKeyCode={multiSelectionKeyCode}
                            >
                                <Paper />
                                {showMiniMapOnCanvas && !isEmpty ? (
                                    <MiniMap<NodeType>
                                        pannable
                                        zoomable
                                        ariaLabel={t('canvas.minimap')}
                                        nodeColor={minimapNodeColor}
                                        nodeStrokeWidth={0}
                                        nodeBorderRadius={6}
                                        maskColor={minimapMaskColor}
                                        maskStrokeColor="var(--color-ring)"
                                        maskStrokeWidth={1}
                                        onClick={centerOnMinimapClick}
                                        className="m-3 overflow-hidden rounded-lg border shadow-lg shadow-overlay/10 dark:shadow-overlay/50"
                                        style={{
                                            width: isDesktop ? 200 : 120,
                                            height: isDesktop ? 136 : 84,
                                        }}
                                    />
                                ) : null}
                            </ReactFlow>
                        </div>
                    </CanvasContextMenu>
                    {isDesktop && !readonly ? (
                        <Dock
                            isSnapping={shiftPressed || snapToGridEnabled}
                            onToggleSnapping={toggleSnapToGrid}
                        />
                    ) : null}
                    {renderOverlay()}
                    {popoverRelationship && editRelationshipPopover ? (
                        <EditRelationshipPopover
                            key={popoverRelationship.id}
                            relationship={popoverRelationship}
                            anchorPosition={editRelationshipPopover.position}
                        />
                    ) : null}
                </div>
                <StatusBar
                    overlappingTableCount={overlapGraph.graph.size}
                    onShowOverlappingTables={pulseOverlappingTables}
                />
            </div>
        </canvasNodeContext.Provider>
    );
};
