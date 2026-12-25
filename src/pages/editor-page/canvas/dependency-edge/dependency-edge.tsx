import React, { useState } from 'react';
import type { Edge, EdgeProps } from '@xyflow/react';
import { getSmoothStepPath, Position } from '@xyflow/react';
import { cn } from '@/lib/utils';
import type { DBDependency } from '@/lib/domain/db-dependency';
import { chooseEdgeSides, EDGE_CORNER, EDGE_SPACING } from '../canvas-layout';
import { useCanvasNode } from '../canvas-node-context';
import { useNodeRange } from '../hooks/use-node-range';

export type DependencyEdgeType = Edge<
    {
        dependency: DBDependency;
        highlighted?: boolean;
        /** Position among the dependencies between the same two tables. */
        pairIndex?: number;
    },
    'dependency-edge'
>;

export const DependencyEdge: React.FC<EdgeProps<DependencyEdgeType>> =
    React.memo(({ id, source, target, sourceX, targetX, selected, data }) => {
        const { inspectDependency } = useCanvasNode();
        const sourceRange = useNodeRange(source, 'y');
        const targetRange = useNodeRange(target, 'y');
        const [isHovered, setIsHovered] = useState(false);

        const sides = chooseEdgeSides(sourceRange, targetRange);
        const [path] = getSmoothStepPath({
            sourceX: Math.round(sourceX),
            sourceY: Math.round(sourceRange[sides.source]),
            sourcePosition:
                sides.source === 'start' ? Position.Top : Position.Bottom,
            targetX: Math.round(targetX),
            targetY: Math.round(targetRange[sides.target]),
            targetPosition:
                sides.target === 'start' ? Position.Top : Position.Bottom,
            borderRadius: EDGE_CORNER,
            offset: ((data?.pairIndex ?? 0) + 1) * EDGE_SPACING,
        });
        const isActive = selected || !!data?.highlighted || isHovered;

        return (
            <g
                onClick={(event) => {
                    if (event.detail === 2) inspectDependency(id);
                }}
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
                    className={cn(
                        'react-flow__edge-path fill-none [stroke-dasharray:6_4]',
                        isActive
                            ? 'stroke-line-active stroke-2'
                            : 'stroke-line stroke-[1.5px]'
                    )}
                />
                <path
                    d={path}
                    strokeOpacity={0}
                    strokeWidth={20}
                    className="react-flow__edge-interaction fill-none"
                />
            </g>
        );
    });

DependencyEdge.displayName = 'DependencyEdge';
