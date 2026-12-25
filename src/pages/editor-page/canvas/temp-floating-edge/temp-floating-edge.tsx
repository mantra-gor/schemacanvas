import React from 'react';
import type { Edge, EdgeProps } from '@xyflow/react';
import { DraftLine } from '../connection-line/draft-line';

export const TEMP_FLOATING_EDGE_ID = '__temp_floating_edge__';

export type TempFloatingEdgeType = Edge<
    {
        // No relationship data - this is a temporary visual edge
    },
    'temp-floating-edge'
>;

/** What follows the pointer after "Add relationship" in the menu of a table. */
export const TempFloatingEdge: React.FC<EdgeProps<TempFloatingEdgeType>> =
    React.memo(
        ({
            sourceX,
            sourceY,
            sourcePosition,
            targetX,
            targetY,
            targetPosition,
        }) => (
            <DraftLine
                sourceX={sourceX}
                sourceY={sourceY}
                sourcePosition={sourcePosition}
                targetX={targetX}
                targetY={targetY}
                targetPosition={targetPosition}
            />
        )
    );

TempFloatingEdge.displayName = 'TempFloatingEdge';
