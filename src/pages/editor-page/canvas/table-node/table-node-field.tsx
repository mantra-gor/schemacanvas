import React, { useState } from 'react';
import { Handle, Position } from '@xyflow/react';
import {
    MessageSquareText,
    Pencil,
    SquareDot,
    SquareMinus,
    SquarePlus,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
    generateDBFieldSuffix,
    getShortTypeName,
    type DBField,
} from '@/lib/domain/db-field';
import { cn } from '@/lib/utils';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';
import { useCanvasNode } from '../canvas-node-context';
import type { DiffStatus } from '../diff-status';
import { ToolButton } from '../tools/tool-button';
import { KeyBadge } from './key-badge';
import { useFieldDiff } from './use-field-diff';

export const LEFT_HANDLE_ID_PREFIX = 'left_rel_';
export const RIGHT_HANDLE_ID_PREFIX = 'right_rel_';
export const TARGET_ID_PREFIX = 'target_rel_';

/** The dot to drag a connection from. Easier to hit than it is to see. */
export const connectionDot =
    'size-2.5 border-[1.5px] after:absolute after:-inset-1.5 after:rounded-full';

/** What kind of connection is being dragged on the canvas right now. */
export type ConnectionKind = 'none' | 'field' | 'dependency';

export interface TableNodeFieldProps {
    tableNodeId: string;
    field: DBField;
    /** The table is hovered or selected: show the connection handles. */
    focused: boolean;
    highlighted: boolean;
    isConnectable: boolean;
    isForeignKey: boolean;
    /** Number of relationships that end at this field. */
    targetEdgeCount: number;
    /** Number of relationships that start at this field. */
    sourceEdgeCount: number;
    connection: ConnectionKind;
    /** A connection is dragged over this table and may end at this field. */
    acceptsConnection: boolean;
}

const arePropsEqual = (
    prevProps: TableNodeFieldProps,
    nextProps: TableNodeFieldProps
) =>
    prevProps.field === nextProps.field &&
    prevProps.focused === nextProps.focused &&
    prevProps.highlighted === nextProps.highlighted &&
    prevProps.isConnectable === nextProps.isConnectable &&
    prevProps.isForeignKey === nextProps.isForeignKey &&
    prevProps.tableNodeId === nextProps.tableNodeId &&
    prevProps.targetEdgeCount === nextProps.targetEdgeCount &&
    prevProps.sourceEdgeCount === nextProps.sourceEdgeCount &&
    prevProps.connection === nextProps.connection &&
    prevProps.acceptsConnection === nextProps.acceptsConnection;

/**
 * Handles of a field that relationships end at. Also rendered for columns a
 * collapsed table does not show, so that their relationships stay drawn.
 */
export const FieldEdgeHandles: React.FC<{
    fieldId: string;
    sourceEdgeCount: number;
    targetEdgeCount: number;
}> = ({ fieldId, sourceEdgeCount, targetEdgeCount }) => (
    <>
        {sourceEdgeCount > 0 ? (
            <Handle
                id={`${LEFT_HANDLE_ID_PREFIX}${fieldId}`}
                className="invisible"
                position={Position.Left}
                type="source"
                isConnectable={false}
            />
        ) : null}
        {Array.from({ length: targetEdgeCount }, (_, index) => (
            <Handle
                id={`${TARGET_ID_PREFIX}${index}_${fieldId}`}
                key={index}
                className="invisible"
                position={Position.Left}
                type="target"
                isConnectable={false}
            />
        ))}
    </>
);

/** Rows that stand out have a bar in front. */
const bar =
    'before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:rounded-bl-[inherit]';

const rowStyles = {
    plain: 'hover:bg-table-hover',
    highlighted: `bg-table-hover ${bar} before:bg-highlight`,
    customType: `bg-warning/15 ${bar} before:bg-warning`,
    added: `bg-added/10 ${bar} before:bg-added`,
    removed: `bg-removed/10 ${bar} before:bg-removed`,
    changed: `bg-changed/15 ${bar} before:bg-changed`,
};

const diffStyles: Record<
    DiffStatus,
    { icon: typeof SquarePlus; className: string }
> = {
    added: { icon: SquarePlus, className: 'text-success' },
    removed: { icon: SquareMinus, className: 'text-danger' },
    changed: { icon: SquareDot, className: 'text-warning' },
};

const EditButton: React.FC<{ name: string; onClick: () => void }> = ({
    name,
    onClick,
}) => {
    const { t } = useTranslation();

    return (
        <ToolButton
            label={t('canvas.edit_column', { name })}
            className="size-6 rounded-sm [&_svg]:size-3.5"
            onClick={onClick}
        >
            <Pencil />
        </ToolButton>
    );
};

export const TableNodeField: React.FC<TableNodeFieldProps> = React.memo(
    ({
        field,
        focused,
        tableNodeId,
        highlighted,
        isConnectable,
        isForeignKey,
        targetEdgeCount,
        sourceEdgeCount,
        connection,
        acceptsConnection,
    }) => {
        const {
            readonly,
            highlightedCustomTypeName,
            databaseType,
            showFieldAttributes,
            enterEditTableMode,
        } = useCanvasNode();
        const { status, before, after } = useFieldDiff(field, tableNodeId);
        const [isHovered, setIsHovered] = useState(false);

        const isCustomTypeHighlighted =
            !!highlightedCustomTypeName &&
            field.type.name === highlightedCustomTypeName;
        const DiffIcon = status ? diffStyles[status].icon : undefined;
        const textStyle = status ? diffStyles[status].className : undefined;

        const getTypeText = ({ type, isArray, ...attributes }: DBField) => {
            const name = getShortTypeName(type.name, {
                withArguments: showFieldAttributes,
            });
            if (!showFieldAttributes) {
                return isArray ? `${name}[]` : name;
            }
            const suffix = generateDBFieldSuffix(
                { type, isArray, ...attributes },
                { databaseType }
            );
            return `${name}${suffix}`;
        };
        const typeBefore = getTypeText(before);
        const typeAfter = getTypeText(after);

        const showSourceHandles =
            isConnectable &&
            !readonly &&
            focused &&
            connection !== 'dependency';

        return (
            <div
                className={cn(
                    'relative flex h-8 items-center gap-1.5 border-t border-table-divider px-3 text-[13px] transition-colors duration-150 last:rounded-b-[calc(var(--radius-lg)-1px)]',
                    rowStyles[
                        status ??
                            (isCustomTypeHighlighted
                                ? 'customType'
                                : highlighted
                                  ? 'highlighted'
                                  : 'plain')
                    ]
                )}
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
            >
                {isConnectable ? (
                    <>
                        {showSourceHandles ? (
                            <>
                                <Handle
                                    id={`${RIGHT_HANDLE_ID_PREFIX}${field.id}`}
                                    className={connectionDot}
                                    position={Position.Right}
                                    type="source"
                                />
                                <Handle
                                    id={`${LEFT_HANDLE_ID_PREFIX}${field.id}`}
                                    className={connectionDot}
                                    position={Position.Left}
                                    type="source"
                                />
                            </>
                        ) : (
                            <FieldEdgeHandles
                                fieldId={field.id}
                                sourceEdgeCount={sourceEdgeCount}
                                targetEdgeCount={0}
                            />
                        )}
                        <FieldEdgeHandles
                            fieldId={field.id}
                            sourceEdgeCount={0}
                            targetEdgeCount={targetEdgeCount}
                        />
                        {acceptsConnection ? (
                            <Handle
                                id={`${TARGET_ID_PREFIX}${targetEdgeCount}_${field.id}`}
                                className="top-0 left-0 size-full transform-none rounded-none border-none opacity-0"
                                position={Position.Left}
                                type="target"
                            />
                        ) : null}
                    </>
                ) : null}

                {DiffIcon ? (
                    <DiffIcon className={cn('size-3.5 shrink-0', textStyle)} />
                ) : null}
                <span
                    className={cn(
                        'min-w-0 truncate',
                        after.primaryKey && 'font-semibold',
                        status === 'removed' && 'line-through',
                        textStyle
                    )}
                >
                    {before.name === after.name ? (
                        after.name
                    ) : (
                        <>
                            <span className="line-through opacity-70">
                                {before.name}
                            </span>{' '}
                            {after.name}
                        </>
                    )}
                </span>
                {after.primaryKey ? <KeyBadge kind="primary" /> : null}
                {isForeignKey ? <KeyBadge kind="foreign" /> : null}
                {after.unique && !after.primaryKey ? (
                    <KeyBadge kind="unique" />
                ) : null}
                {field.comments ? (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <MessageSquareText className="size-3 shrink-0 text-muted-foreground" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs wrap-break-word whitespace-pre-wrap">
                            {field.comments}
                        </TooltipContent>
                    </Tooltip>
                ) : null}

                <div className="ml-auto flex max-w-3/5 shrink-0 items-center gap-1 pl-1">
                    {isHovered && !readonly ? (
                        <EditButton
                            name={field.name}
                            onClick={() =>
                                enterEditTableMode(tableNodeId, field.id)
                            }
                        />
                    ) : null}
                    <span
                        className={cn(
                            'min-w-0 truncate font-mono text-2xs text-muted-foreground',
                            textStyle
                        )}
                    >
                        {typeBefore === typeAfter ? null : (
                            <span className="mr-1 line-through opacity-70">
                                {typeBefore}
                            </span>
                        )}
                        {typeAfter}
                        {before.nullable === after.nullable ? (
                            after.nullable && '?'
                        ) : (
                            <span
                                className={
                                    after.nullable
                                        ? 'font-bold'
                                        : 'line-through opacity-70'
                                }
                            >
                                ?
                            </span>
                        )}
                    </span>
                </div>
            </div>
        );
    },
    arePropsEqual
);

TableNodeField.displayName = 'TableNodeField';
