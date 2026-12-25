import React from 'react';
import type { GetSmoothStepPathParams } from '@xyflow/react';
import { getSmoothStepPath } from '@xyflow/react';
import { EDGE_CORNER } from '../canvas-layout';

/** A line that is still being drawn: from a table to the pointer. */
export const DraftLine: React.FC<GetSmoothStepPathParams> = (ends) => {
    const [path] = getSmoothStepPath({ ...ends, borderRadius: EDGE_CORNER });

    return (
        <g className="pointer-events-none">
            <path
                d={path}
                className="fill-none stroke-ring stroke-2 [stroke-dasharray:5]"
            />
            <circle
                cx={ends.targetX}
                cy={ends.targetY}
                r={4}
                className="fill-handle stroke-handle-border stroke-[1.5px]"
            />
        </g>
    );
};
