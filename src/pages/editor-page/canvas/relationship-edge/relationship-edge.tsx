import React, { useState } from 'react';
import type { Edge, EdgeProps } from '@xyflow/react';
import { getSmoothStepPath, Position } from '@xyflow/react';
import { Ellipsis } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';
import { focusRing } from '@/components/styles';
import { useDiff } from '@/context/diff-context/use-diff';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import { cn } from '@/lib/utils';
import { chooseEdgeSides, EDGE_CORNER, EDGE_SPACING } from '../canvas-layout';
import { useCanvasNode } from '../canvas-node-context';
import { useNodeRange } from '../hooks/use-node-range';
import { useZoom } from '../hooks/use-zoom';
import {
    getLineEndPath,
    getLineEnds,
    LINE_END_LENGTH,
} from './relationship-path';

export type RelationshipEdgeType = Edge<
    {
        relationship: DBRelationship;
        highlighted?: boolean;
        /** Whether the foreign key column may be empty. */
        isOptional?: boolean;
        /**
         * Position among the edges between the same two tables; columns of
         * one composite foreign key share it.
         */
        pairIndex?: number;
    },
    'relationship-edge'
>;

const EDIT_BUTTON_SIZE = 24;

/** Follows the zoom on its own, so that its content does not have to. */
const FixedSizeObject: React.FC<{
    x: number;
    y: number;
    size: number;
    children: React.ReactNode;
}> = ({ x, y, size, children }) => {
    const zoom = useZoom();

    return (
        <foreignObject
            x={-size / 2}
            y={-size / 2}
            width={size}
            height={size}
            transform={`translate(${x} ${y}) scale(${1 / zoom})`}
            className="pointer-events-auto overflow-visible"
        >
            {children}
        </foreignObject>
    );
};

const EditButton: React.FC<{
    x: number;
    y: number;
    onClick: (event: React.MouseEvent) => void;
}> = ({ x, y, onClick }) => {
    const { t } = useTranslation();

    return (
        <FixedSizeObject x={x} y={y} size={EDIT_BUTTON_SIZE}>
            <Tooltip>
                <TooltipTrigger asChild>
                    <button
                        type="button"
                        aria-label={t('canvas.edit_relationship')}
                        className={cn(
                            'flex size-6 items-center justify-center rounded-full border border-line-active bg-card text-card-foreground shadow-md shadow-overlay/20 transition-colors hover:bg-selected hover:text-selected-foreground pointer-coarse:-m-2 pointer-coarse:size-10',
                            focusRing
                        )}
                        onClick={onClick}
                    >
                        <Ellipsis className="size-4" />
                    </button>
                </TooltipTrigger>
                <TooltipContent>{t('canvas.edit_relationship')}</TooltipContent>
            </Tooltip>
        </FixedSizeObject>
    );
};

export const RelationshipEdge: React.FC<EdgeProps<RelationshipEdgeType>> =
    React.memo(({ id, source, target, sourceY, targetY, selected, data }) => {
        const { showCardinality, openRelationshipPopover, hasDiff } =
            useCanvasNode();
        const { checkIfRelationshipRemoved, checkIfNewRelationship } =
            useDiff();
        const sourceRange = useNodeRange(source, 'x');
        const targetRange = useNodeRange(target, 'x');
        const [isHovered, setIsHovered] = useState(false);

        const sides = chooseEdgeSides(sourceRange, targetRange);
        const start = {
            x: Math.round(sourceRange[sides.source]),
            y: Math.round(sourceY),
        };
        const end = {
            x: Math.round(targetRange[sides.target]),
            y: Math.round(targetY),
        };
        const [path, labelX, labelY] = getSmoothStepPath({
            sourceX: start.x,
            sourceY: start.y,
            sourcePosition:
                sides.source === 'start' ? Position.Left : Position.Right,
            targetX: end.x,
            targetY: end.y,
            targetPosition:
                sides.target === 'start' ? Position.Left : Position.Right,
            borderRadius: EDGE_CORNER,
            offset:
                ((data?.pairIndex ?? 0) + 1) * EDGE_SPACING +
                (showCardinality ? LINE_END_LENGTH : 0),
        });

        const ends =
            data && showCardinality
                ? getLineEnds(data.relationship, !!data.isOptional)
                : undefined;

        const isActive = selected || !!data?.highlighted || isHovered;
        const isAdded =
            hasDiff && checkIfNewRelationship({ relationshipId: id });
        const isRemoved =
            hasDiff && checkIfRelationshipRemoved({ relationshipId: id });
        const lineStyle = cn(
            isActive
                ? 'stroke-line-active stroke-2'
                : 'stroke-line stroke-[1.5px]',
            isAdded && 'stroke-added stroke-3',
            isRemoved && 'stroke-removed stroke-3'
        );

        const openPopover = (event: React.MouseEvent) => {
            event.preventDefault();
            event.stopPropagation();
            openRelationshipPopover({
                relationshipId: id,
                position: { x: event.clientX, y: event.clientY },
            });
        };

        return (
            <g
                onClick={(event) => {
                    if (event.detail === 2) openPopover(event);
                }}
                onContextMenu={openPopover}
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
            >
                {isActive ? (
                    <path
                        d={path}
                        className={cn(
                            'fill-none stroke-8',
                            selected
                                ? 'stroke-highlight/60'
                                : 'stroke-highlight/30'
                        )}
                    />
                ) : null}
                <path
                    id={id}
                    d={path}
                    className={cn('react-flow__edge-path fill-none', lineStyle)}
                />
                {ends ? (
                    <path
                        d={
                            getLineEndPath(ends.source, {
                                ...start,
                                side:
                                    sides.source === 'start' ? 'left' : 'right',
                            }) +
                            getLineEndPath(ends.target, {
                                ...end,
                                side:
                                    sides.target === 'start' ? 'left' : 'right',
                            })
                        }
                        className={cn('fill-canvas', lineStyle)}
                    />
                ) : null}
                <path
                    d={path}
                    strokeOpacity={0}
                    strokeWidth={20}
                    className="react-flow__edge-interaction fill-none"
                >
                    {data?.relationship.name ? (
                        <title>{data.relationship.name}</title>
                    ) : null}
                </path>
                {selected ? (
                    <EditButton x={labelX} y={labelY} onClick={openPopover} />
                ) : null}
            </g>
        );
    });

RelationshipEdge.displayName = 'RelationshipEdge';
