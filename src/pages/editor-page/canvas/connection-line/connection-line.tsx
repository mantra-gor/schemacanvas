import React from 'react';
import type { ConnectionLineComponentProps } from '@xyflow/react';
import type { NodeType } from '../canvas';
import { DraftLine } from './draft-line';

/** What follows the pointer while a relationship is dragged from a column. */
export const ConnectionLine: React.FC<
    ConnectionLineComponentProps<NodeType>
> = ({ fromX, fromY, fromPosition, toX, toY, toPosition }) => (
    <DraftLine
        sourceX={fromX}
        sourceY={fromY}
        sourcePosition={fromPosition}
        targetX={toX}
        targetY={toY}
        targetPosition={toPosition}
    />
);
