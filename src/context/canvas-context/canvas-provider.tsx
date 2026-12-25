import React, {
    type ReactNode,
    useCallback,
    useState,
    useMemo,
    useRef,
} from 'react';
import type { CanvasContext, CanvasEvent } from './canvas-context';
import { canvasContext } from './canvas-context';
import { useDiagram } from '@/hooks/use-diagram';
import { adjustTablePositions } from '@/lib/domain/db-table';
import { useReactFlow, useStoreApi } from '@xyflow/react';
import { useDiagramFilter } from '../diagram-filter-context/use-diagram-filter';
import { filterTable } from '@/lib/domain/diagram-filter/filter';
import { defaultSchemas } from '@/lib/data/default-schemas';
import {
    CREATE_RELATIONSHIP_CARD_HEIGHT,
    CREATE_RELATIONSHIP_CARD_WIDTH,
    CREATE_RELATIONSHIP_NODE_ID,
    type CreateRelationshipNodeType,
} from '@/pages/editor-page/canvas/create-relationship-node/create-relationship-node';
import { useEventEmitter } from 'ahooks';
import { useLocalConfig } from '@/hooks/use-local-config';
import { useBreakpoint } from '@/hooks/use-breakpoint';

const CARD_MARGIN = 12;

interface CanvasProviderProps {
    children: ReactNode;
}

export const CanvasProvider = ({ children }: CanvasProviderProps) => {
    const {
        tables,
        relationships,
        updateTablesState,
        databaseType,
        areas,
        notes,
        readonly = false,
    } = useDiagram();
    const { filter } = useDiagramFilter();
    const { showDBViews } = useLocalConfig();
    const { isMd: isDesktop } = useBreakpoint('md');
    const { fitView, screenToFlowPosition, setNodes } = useReactFlow();
    const flowStore = useStoreApi();
    const [editTableModeTable, setEditTableModeTable] = useState<{
        tableId: string;
        fieldId?: string;
    } | null>(null);

    const [editRelationshipPopover, setEditRelationshipPopover] = useState<{
        relationshipId: string;
        position: { x: number; y: number };
    } | null>(null);

    const events = useEventEmitter<CanvasEvent>();

    const [tempFloatingEdge, setTempFloatingEdge] =
        useState<CanvasContext['tempFloatingEdge']>(null);

    const [hoveringTableId, setHoveringTableId] = useState<string | null>(null);

    const pendingSelectionRef = useRef<Set<string> | null>(null);
    const [pendingSelectionVersion, setPendingSelectionVersion] = useState(0);

    // Read through a ref so that reorderTables keeps its identity while the
    // diagram changes; every consumer of the context would re-render otherwise.
    const latestRef = useRef({
        tables,
        relationships,
        areas,
        notes,
        filter,
        databaseType,
        showDBViews,
    });
    latestRef.current = {
        tables,
        relationships,
        areas,
        notes,
        filter,
        databaseType,
        showDBViews,
    };

    const hasDock = isDesktop && !readonly;
    const showAll: CanvasContext['showAll'] = useCallback(
        ({ duration = 500 } = {}) => {
            fitView({
                duration,
                maxZoom: 0.8,
                padding: hasDock
                    ? { x: '36px', y: '36px', left: '84px' }
                    : '24px',
            });
        },
        [fitView, hasDock]
    );

    const reorderTables = useCallback(
        (
            options: { updateHistory?: boolean } = {
                updateHistory: true,
            }
        ) => {
            const {
                tables,
                relationships,
                areas,
                notes,
                filter,
                databaseType,
            } = latestRef.current;
            const newTables = adjustTablePositions({
                relationships,
                tables: tables.filter(
                    (table) =>
                        filterTable({
                            table: {
                                id: table.id,
                                schema: table.schema,
                            },
                            filter,
                            options: {
                                defaultSchema: defaultSchemas[databaseType],
                            },
                        }) &&
                        (latestRef.current.showDBViews ? true : !table.isView)
                ),
                areas,
                notes,
            });
            const newPositions = new Map(
                newTables.map((table) => [table.id, table])
            );

            updateTablesState(
                (currentTables) =>
                    currentTables.map((table) => {
                        const newTable = newPositions.get(table.id);
                        return {
                            id: table.id,
                            x: newTable?.x ?? table.x,
                            y: newTable?.y ?? table.y,
                        };
                    }),
                {
                    updateHistory: options.updateHistory ?? true,
                    forceOverride: false,
                }
            );

            setTimeout(showAll, 500);
        },
        [updateTablesState, showAll]
    );

    const requestSelection = useCallback((nodeIds: string[]) => {
        pendingSelectionRef.current = new Set(nodeIds);
        setPendingSelectionVersion((version) => version + 1);
    }, []);

    const startFloatingEdgeCreation: CanvasContext['startFloatingEdgeCreation'] =
        useCallback(({ sourceNodeId }) => {
            setTempFloatingEdge({
                sourceNodeId,
            });
        }, []);

    const endFloatingEdgeCreation: CanvasContext['endFloatingEdgeCreation'] =
        useCallback(() => {
            setTempFloatingEdge(null);
            setHoveringTableId(null);
        }, []);

    const hideCreateRelationshipNode: CanvasContext['hideCreateRelationshipNode'] =
        useCallback(() => {
            setNodes((nds) => {
                const next = nds.filter(
                    (n) => n.id !== CREATE_RELATIONSHIP_NODE_ID
                );
                return next.length === nds.length ? nds : next;
            });
            endFloatingEdgeCreation();
        }, [setNodes, endFloatingEdgeCreation]);

    const openRelationshipPopover: CanvasContext['openRelationshipPopover'] =
        useCallback(({ relationshipId, position }) => {
            setEditRelationshipPopover({ relationshipId, position });
        }, []);

    const closeRelationshipPopover: CanvasContext['closeRelationshipPopover'] =
        useCallback(() => {
            setEditRelationshipPopover(null);
        }, []);

    const showCreateRelationshipNode: CanvasContext['showCreateRelationshipNode'] =
        useCallback(
            ({ sourceTableId, targetTableId, x, y }) => {
                setTempFloatingEdge((edge) =>
                    edge
                        ? {
                              ...edge,
                              targetNodeId: targetTableId,
                          }
                        : null
                );
                // At the click, but not beyond the edges of the canvas
                const canvas = flowStore
                    .getState()
                    .domNode?.getBoundingClientRect();
                const right = canvas?.right ?? window.innerWidth;
                const bottom = canvas?.bottom ?? window.innerHeight;
                const position = screenToFlowPosition({
                    x: Math.min(
                        x,
                        right - CREATE_RELATIONSHIP_CARD_WIDTH - CARD_MARGIN
                    ),
                    y: Math.min(
                        y,
                        bottom - CREATE_RELATIONSHIP_CARD_HEIGHT - CARD_MARGIN
                    ),
                });

                const newNode: CreateRelationshipNodeType = {
                    id: CREATE_RELATIONSHIP_NODE_ID,
                    type: 'create-relationship',
                    position,
                    data: {
                        sourceTableId,
                        targetTableId,
                    },
                    draggable: true,
                    selectable: false,
                    zIndex: 1000,
                };

                setNodes((nds) => {
                    const nodesWithoutOldCreateRelationshipNode = nds.filter(
                        (n) => n.id !== CREATE_RELATIONSHIP_NODE_ID
                    );
                    return [...nodesWithoutOldCreateRelationshipNode, newNode];
                });
            },
            [flowStore, screenToFlowPosition, setNodes]
        );

    const value = useMemo(
        (): CanvasContext => ({
            reorderTables,
            showAll,
            requestSelection,
            pendingSelectionRef,
            pendingSelectionVersion,
            editTableModeTable,
            setEditTableModeTable,
            openRelationshipPopover,
            closeRelationshipPopover,
            editRelationshipPopover,
            tempFloatingEdge,
            startFloatingEdgeCreation,
            endFloatingEdgeCreation,
            hoveringTableId,
            setHoveringTableId,
            showCreateRelationshipNode,
            hideCreateRelationshipNode,
            events,
        }),
        [
            reorderTables,
            showAll,
            requestSelection,
            pendingSelectionVersion,
            editTableModeTable,
            openRelationshipPopover,
            closeRelationshipPopover,
            editRelationshipPopover,
            tempFloatingEdge,
            startFloatingEdgeCreation,
            endFloatingEdgeCreation,
            hoveringTableId,
            showCreateRelationshipNode,
            hideCreateRelationshipNode,
            events,
        ]
    );

    return (
        <canvasContext.Provider value={value}>
            {children}
        </canvasContext.Provider>
    );
};
