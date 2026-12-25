import { useStore } from '@xyflow/react';
import type { NodeRange } from '../canvas-layout';

const isSameRange = (a: NodeRange, b: NodeRange) =>
    a.start === b.start && a.end === b.end;

/** Where a node begins and ends, from left to right or from top to bottom. */
export const useNodeRange = (nodeId: string, axis: 'x' | 'y'): NodeRange =>
    useStore((state) => {
        const node = state.nodeLookup.get(nodeId);
        const start = node?.internals.positionAbsolute[axis] ?? 0;
        const size = node?.measured[axis === 'x' ? 'width' : 'height'] ?? 0;
        return { start, end: start + size };
    }, isSameRange);
