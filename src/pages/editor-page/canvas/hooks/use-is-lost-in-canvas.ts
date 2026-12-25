import { useCallback, useEffect, useState } from 'react';
import { useOnViewportChange, useStore, useStoreApi } from '@xyflow/react';
import { useDebounce } from '@/hooks/use-debounce-v2';
import type { NodeType } from '../canvas';
import { getTableDimensions } from '../canvas-utils';

const getNodeSize = (node: NodeType) =>
    node.type === 'table'
        ? getTableDimensions(node.data.table)
        : { width: node.width ?? 0, height: node.height ?? 0 };

/** Whether the diagram shows something, but all of it is out of view. */
export const useIsLostInCanvas = (): boolean => {
    const store = useStoreApi<NodeType>();
    const nodeCount = useStore((state) => state.nodes.length);
    const [isLost, setIsLost] = useState(false);

    const check = useCallback(() => {
        const { nodes, width, height, transform } = store.getState();
        const [x, y, zoom] = transform;
        const shownNodes = nodes.filter((node) => !node.hidden);
        const isInView = (node: NodeType) => {
            const size = getNodeSize(node);
            const left = node.position.x * zoom + x;
            const top = node.position.y * zoom + y;
            return (
                left <= width &&
                left + size.width * zoom >= 0 &&
                top <= height &&
                top + size.height * zoom >= 0
            );
        };
        setIsLost(shownNodes.length > 0 && !shownNodes.some(isInView));
    }, [store]);
    const checkLater = useDebounce(check, 1000);

    // Found again: say so at once. Lost: not while the view is still moved.
    useOnViewportChange({ onEnd: isLost ? check : checkLater });
    useEffect(() => {
        if (isLost) check();
    }, [nodeCount, isLost, check]);

    return isLost;
};
