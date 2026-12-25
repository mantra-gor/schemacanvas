import React, {
    useCallback,
    useState,
    useMemo,
    useRef,
    useEffect,
} from 'react';
import type { NodeProps, Node } from '@xyflow/react';
import {
    NodeResizer,
    useConnection,
    useUpdateNodeInternals,
    Handle,
    Position,
} from '@xyflow/react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
    MAX_TABLE_SIZE,
    MIN_TABLE_SIZE,
    TABLE_MINIMIZED_FIELDS,
    type DBTable,
} from '@/lib/domain/db-table';
import type { ConnectionKind } from './table-node-field';
import {
    FieldEdgeHandles,
    LEFT_HANDLE_ID_PREFIX,
    RIGHT_HANDLE_ID_PREFIX,
    TableNodeField,
} from './table-node-field';
import type { DBField } from '@/lib/domain/db-field';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import {
    BOTTOM_SOURCE_HANDLE_ID_PREFIX,
    TableNodeDependencyIndicator,
    TOP_SOURCE_HANDLE_ID_PREFIX,
} from './table-node-dependency-indicator';
import { focusRing } from '@/components/styles';
import { useDiff } from '@/context/diff-context/use-diff';
import type { DiffStatus } from '../diff-status';
import { diffFrames } from '../diff-status';
import { DiffStatusBadge } from '../diff-status-badge';
import { TableNodeHeader } from './table-node-header';
import { TableEditMode } from './table-edit-mode/table-edit-mode';
import { useCanvas } from '@/hooks/use-canvas';
import { useCanvasNode } from '../canvas-node-context';
import type { TableEdgeCounts } from '../canvas-layout';
import { EMPTY_EDGE_COUNTS, getCollapsedVisibleFields } from '../canvas-layout';
import { selectedFrame } from '../node-styles';

export const TABLE_RELATIONSHIP_SOURCE_HANDLE_ID_PREFIX = 'table_rel_source_';
export const TABLE_RELATIONSHIP_TARGET_HANDLE_ID_PREFIX = 'table_rel_target_';

export type TableNodeType = Node<
    {
        table: DBTable;
        isOverlapping: boolean;
        highlightOverlappingTables?: boolean;
        hasHighlightedCustomType?: boolean;
        isRelationshipCreatingTarget?: boolean;
        edgeCounts?: TableEdgeCounts;
        /** Columns of relationships that are selected or highlighted. */
        highlightedFieldIds?: string[];
        /** Columns that hold a foreign key. */
        foreignKeyFieldIds?: string[];
    },
    'table'
>;

const NO_IDS: string[] = [];

const connectionKindOf = (handleId: string | null | undefined) => {
    if (!handleId) return 'none';
    if (
        handleId.startsWith(TOP_SOURCE_HANDLE_ID_PREFIX) ||
        handleId.startsWith(BOTTOM_SOURCE_HANDLE_ID_PREFIX)
    ) {
        return 'dependency';
    }
    if (
        handleId.startsWith(LEFT_HANDLE_ID_PREFIX) ||
        handleId.startsWith(RIGHT_HANDLE_ID_PREFIX)
    ) {
        return 'field';
    }
    return 'none';
};

export const TableNode: React.FC<NodeProps<TableNodeType>> = React.memo(
    ({
        selected,
        dragging,
        id,
        data: {
            table,
            isOverlapping,
            highlightOverlappingTables,
            hasHighlightedCustomType,
            isRelationshipCreatingTarget,
            edgeCounts = EMPTY_EDGE_COUNTS,
            highlightedFieldIds = NO_IDS,
            foreignKeyFieldIds = NO_IDS,
        },
    }) => {
        const { updateTable, readonly, enterEditTableMode } = useCanvasNode();
        const expanded = !!table.expanded;
        const { t } = useTranslation();
        const [isHovering, setIsHovering] = useState(false);
        const {
            setEditTableModeTable,
            editTableModeTable,
            setHoveringTableId,
            showCreateRelationshipNode,
            tempFloatingEdge,
        } = useCanvas();
        const updateNodeInternals = useUpdateNodeInternals();

        const editTableMode = editTableModeTable?.tableId === table.id;
        const editTableModeFieldId = editTableMode
            ? editTableModeTable?.fieldId
            : undefined;

        // Keep the table height fixed while it is edited in place.
        const [editModeInitialFieldCount, setEditModeInitialFieldCount] =
            useState<number | null>(null);

        // "<kind>|<from node>|<from handle>" while a connection is dragged.
        const connectionKey = useConnection((connection) =>
            connection.inProgress
                ? `${connectionKindOf(connection.fromHandle.id)}|${connection.fromNode.id}|${connection.fromHandle.id ?? ''}`
                : ''
        );
        const [connectionKindRaw, connectionFromNode, connectionFromHandle] =
            connectionKey.split('|');
        const connectionKind: ConnectionKind =
            (connectionKindRaw as ConnectionKind) || 'none';

        const isTarget =
            isHovering &&
            connectionKind !== 'none' &&
            (connectionFromNode !== table.id || connectionKind === 'field');

        const {
            getTableNewName,
            getTableNewColor,
            checkIfTableHasChange,
            checkIfNewTable,
            checkIfTableRemoved,
            isSummaryOnly,
        } = useDiff();
        const { hasDiff } = useCanvasNode();

        const fields = table.fields;

        useEffect(() => {
            if (editTableMode && editModeInitialFieldCount === null) {
                setEditModeInitialFieldCount(fields.length);
            } else if (!editTableMode && editModeInitialFieldCount !== null) {
                setEditModeInitialFieldCount(null);
            }
        }, [editTableMode, fields.length, editModeInitialFieldCount]);

        const newName = hasDiff
            ? getTableNewName({ tableId: table.id })?.new
            : undefined;
        const color =
            (hasDiff && getTableNewColor({ tableId: table.id })?.new) ||
            table.color;
        const diffStatus = useMemo((): DiffStatus | undefined => {
            if (!hasDiff) return undefined;
            if (checkIfNewTable({ tableId: table.id })) return 'added';
            if (checkIfTableRemoved({ tableId: table.id })) return 'removed';
            return !isSummaryOnly &&
                checkIfTableHasChange({ tableId: table.id })
                ? 'changed'
                : undefined;
        }, [
            hasDiff,
            isSummaryOnly,
            checkIfTableHasChange,
            checkIfNewTable,
            checkIfTableRemoved,
            table.id,
        ]);

        const highlightedFieldIdSet = useMemo(
            () => new Set(highlightedFieldIds),
            [highlightedFieldIds]
        );
        const foreignKeyFieldIdSet = useMemo(
            () => new Set(foreignKeyFieldIds),
            [foreignKeyFieldIds]
        );
        const relatedFieldIds = useMemo(
            () =>
                new Set([
                    ...Object.keys(edgeCounts.source),
                    ...Object.keys(edgeCounts.target),
                ]),
            [edgeCounts]
        );

        const focused = (!!selected && !dragging) || isHovering;

        const toggleExpand = useCallback(() => {
            updateTable(table.id, { expanded: !table.expanded });
        }, [table.id, table.expanded, updateTable]);

        const fieldsToConsider = useMemo(
            () =>
                editTableMode && editModeInitialFieldCount !== null
                    ? fields.slice(0, editModeInitialFieldCount)
                    : fields,
            [fields, editTableMode, editModeInitialFieldCount]
        );

        const visibleFields = useMemo(
            () =>
                expanded
                    ? fieldsToConsider
                    : getCollapsedVisibleFields(
                          fieldsToConsider,
                          relatedFieldIds
                      ),
            [expanded, fieldsToConsider, relatedFieldIds]
        );

        // Relationships of columns a collapsed table hides end at its footer.
        const hiddenRelatedFields = useMemo(() => {
            if (visibleFields.length === fieldsToConsider.length) {
                return NO_IDS;
            }
            const visibleIds = new Set(visibleFields.map((f) => f.id));
            return fieldsToConsider
                .filter(
                    (f) => !visibleIds.has(f.id) && relatedFieldIds.has(f.id)
                )
                .map((f) => f.id);
        }, [visibleFields, fieldsToConsider, relatedFieldIds]);

        // React Flow measures handles when the node mounts; it has to measure
        // again when handles appear, disappear or move.
        const handlesKey = [
            focused,
            connectionKind,
            isTarget,
            isRelationshipCreatingTarget,
            visibleFields.map((f) => f.id).join(','),
            JSON.stringify(edgeCounts),
        ].join('|');
        const handlesKeyRef = useRef(handlesKey);
        useEffect(() => {
            if (handlesKeyRef.current === handlesKey) {
                return;
            }
            handlesKeyRef.current = handlesKey;
            updateNodeInternals(id);
        }, [handlesKey, id, updateNodeInternals]);

        const isPartOfCreatingRelationship =
            tempFloatingEdge?.sourceNodeId === id ||
            (isRelationshipCreatingTarget &&
                tempFloatingEdge?.targetNodeId === id) ||
            (!!tempFloatingEdge && isHovering);
        const isActive = selected || isTarget || isPartOfCreatingRelationship;

        const fieldCount = fieldsToConsider.length;

        return (
            <>
                {editTableMode ? (
                    <TableEditMode
                        table={table}
                        color={color}
                        focusFieldId={editTableModeFieldId}
                        onClose={() => setEditTableModeTable(null)}
                    />
                ) : null}
                <div
                    className={cn(
                        'flex w-full flex-col rounded-lg border border-table-border bg-table text-foreground motion-reduce:animate-none',
                        table.isView && 'border-dashed',
                        isActive
                            ? selectedFrame
                            : 'shadow-md shadow-overlay/10',
                        (isOverlapping || hasHighlightedCustomType) &&
                            'ring-2 ring-warning ring-offset-2 ring-offset-canvas',
                        hasHighlightedCustomType &&
                            !isOverlapping &&
                            'animate-pulse-once',
                        isOverlapping &&
                            highlightOverlappingTables &&
                            'animate-pulse-twice',
                        diffStatus && diffFrames[diffStatus],
                        editTableMode && 'invisible'
                    )}
                    onClick={(e) => {
                        if (e.detail === 2 && !readonly) {
                            // Clicking a button twice is not a double-click
                            if ((e.target as Element).closest('button')) return;
                            e.stopPropagation();
                            enterEditTableMode(table.id);
                        } else if (
                            e.detail === 1 &&
                            !readonly &&
                            isRelationshipCreatingTarget &&
                            tempFloatingEdge
                        ) {
                            e.stopPropagation();
                            showCreateRelationshipNode({
                                sourceTableId: tempFloatingEdge.sourceNodeId,
                                targetTableId: table.id,
                                x: e.clientX,
                                y: e.clientY,
                            });
                        }
                    }}
                    onMouseEnter={() => {
                        setIsHovering(true);
                        if (tempFloatingEdge) {
                            setHoveringTableId(table.id);
                        }
                    }}
                    onMouseLeave={() => {
                        setIsHovering(false);
                        if (tempFloatingEdge) {
                            setHoveringTableId(null);
                        }
                    }}
                >
                    {focused ? (
                        <NodeResizer
                            isVisible
                            lineClassName="border-none! w-2!"
                            minWidth={MIN_TABLE_SIZE}
                            maxWidth={MAX_TABLE_SIZE}
                            shouldResize={(event) => event.dy === 0}
                            handleClassName="hidden!"
                        />
                    ) : null}
                    {/* Center handle for floating edge creation */}
                    {!readonly && tempFloatingEdge ? (
                        <Handle
                            id={`${TABLE_RELATIONSHIP_SOURCE_HANDLE_ID_PREFIX}${table.id}`}
                            type="source"
                            position={Position.Top}
                            className="invisible top-1/2 left-1/2 size-1 -translate-1/2 transform-none"
                        />
                    ) : null}
                    {/* Target handle covering entire table for floating edge creation */}
                    {!readonly && tempFloatingEdge ? (
                        <Handle
                            id={`${TABLE_RELATIONSHIP_TARGET_HANDLE_ID_PREFIX}${table.id}`}
                            type="target"
                            position={Position.Top}
                            className="top-0 left-0 size-full transform-none rounded-none border-none opacity-0"
                            isConnectable={isRelationshipCreatingTarget}
                        />
                    ) : null}
                    <TableNodeDependencyIndicator
                        table={table}
                        focused={focused}
                        dependencyTargetCount={edgeCounts.dependencyTargets}
                        connection={connectionKind}
                        acceptsConnection={
                            isHovering &&
                            connectionKind === 'dependency' &&
                            connectionFromNode !== table.id
                        }
                    />
                    {diffStatus ? (
                        <DiffStatusBadge status={diffStatus} />
                    ) : null}
                    <TableNodeHeader
                        table={table}
                        color={color}
                        newName={newName}
                        focused={focused}
                    />
                    {visibleFields.map((field: DBField) => (
                        <TableNodeField
                            key={field.id}
                            focused={focused}
                            tableNodeId={id}
                            field={field}
                            highlighted={highlightedFieldIdSet.has(field.id)}
                            isConnectable={!table.isView}
                            isForeignKey={foreignKeyFieldIdSet.has(field.id)}
                            targetEdgeCount={edgeCounts.target[field.id] ?? 0}
                            sourceEdgeCount={edgeCounts.source[field.id] ?? 0}
                            connection={connectionKind}
                            acceptsConnection={
                                isTarget &&
                                connectionKind === 'field' &&
                                !table.isView &&
                                !(
                                    connectionFromNode === table.id &&
                                    connectionFromHandle?.endsWith(field.id)
                                )
                            }
                        />
                    ))}
                    {fieldCount > TABLE_MINIMIZED_FIELDS ? (
                        <div className="relative h-8 border-t border-table-divider">
                            {hiddenRelatedFields.map((fieldId) => (
                                <FieldEdgeHandles
                                    key={fieldId}
                                    fieldId={fieldId}
                                    sourceEdgeCount={
                                        edgeCounts.source[fieldId] ?? 0
                                    }
                                    targetEdgeCount={
                                        edgeCounts.target[fieldId] ?? 0
                                    }
                                />
                            ))}
                            <button
                                type="button"
                                aria-expanded={expanded}
                                className={cn(
                                    'flex size-full items-center justify-center gap-1 rounded-b-[calc(var(--radius-lg)-1px)] text-xs text-muted-foreground transition-colors hover:bg-table-hover hover:text-foreground [&_svg]:size-3.5',
                                    focusRing
                                )}
                                onClick={toggleExpand}
                            >
                                {expanded ? <ChevronUp /> : <ChevronDown />}
                                {expanded ? t('show_less') : t('show_more')}
                                {expanded ? null : (
                                    <span className="font-mono text-2xs">
                                        +{fieldCount - visibleFields.length}
                                    </span>
                                )}
                            </button>
                        </div>
                    ) : null}
                </div>
            </>
        );
    }
);

TableNode.displayName = 'TableNode';
