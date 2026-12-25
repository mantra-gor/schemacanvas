import { useMemo } from 'react';
import { useReactFlow, useStoreApi } from '@xyflow/react';
import type { ReactFlowState } from '@xyflow/react';
import { useLayout } from '@/hooks/use-layout';

interface FocusOptions {
    select?: boolean;
}

interface FocusTarget {
    /** What has to be on screen: the object, or both ends of a line. */
    nodeIds: string[];
    /** The line, if the object is one. */
    edgeId?: string;
    minZoom?: number;
}

/** How long to wait for something that was hidden until now. */
const APPEAR_TIMEOUT = 2000;

const isShown = (
    { nodeLookup, edgeLookup }: ReactFlowState,
    { nodeIds, edgeId }: FocusTarget
) =>
    nodeIds.every((id) => {
        const node = nodeLookup.get(id);
        return !!node && !node.hidden && !!node.measured.width;
    }) &&
    (!edgeId || edgeLookup.has(edgeId));

/** Selects objects on the canvas, and moves the canvas to them. */
export const useFocusOn = () => {
    const { fitView } = useReactFlow();
    const store = useStoreApi();
    const { uncoverCanvas } = useLayout();

    return useMemo(() => {
        /** Selects one table, area or note, and nothing else. */
        const selectNode = (id: string) =>
            store.getState().addSelectedNodes([id]);

        /** Selects one relationship or dependency, and nothing else. */
        const selectEdge = (id: string) =>
            store.getState().addSelectedEdges([id]);

        const clearSelection = () => store.getState().resetSelectedElements();

        let stopWaiting = () => {};

        /** What was just added or made visible appears a moment later. */
        const whenShown = (target: FocusTarget, onShown: () => void) => {
            stopWaiting();
            if (isShown(store.getState(), target)) {
                onShown();
                return;
            }
            const unsubscribe = store.subscribe((state) => {
                if (!isShown(state, target)) return;
                stopWaiting();
                onShown();
            });
            const timeout = setTimeout(unsubscribe, APPEAR_TIMEOUT);
            stopWaiting = () => {
                unsubscribe();
                clearTimeout(timeout);
            };
        };

        const focusOn = (
            target: FocusTarget,
            { select = true }: FocusOptions = {}
        ) => {
            const { nodeIds, edgeId, minZoom } = target;
            whenShown(target, () => {
                if (select && edgeId) selectEdge(edgeId);
                if (select && !edgeId) selectNode(nodeIds[0]);
                void fitView({
                    duration: 500,
                    maxZoom: 1,
                    minZoom,
                    nodes: nodeIds.map((id) => ({ id })),
                });
            });
            uncoverCanvas();
        };

        return {
            selectNode,
            selectEdge,
            clearSelection,

            focusOnTable: (id: string, options?: FocusOptions) =>
                focusOn({ nodeIds: [id], minZoom: 1 }, options),
            focusOnNote: (id: string, options?: FocusOptions) =>
                focusOn({ nodeIds: [id], minZoom: 1 }, options),

            // These can be larger than the screen: it shows all of them.
            focusOnArea: (id: string, options?: FocusOptions) =>
                focusOn({ nodeIds: [id] }, options),
            focusOnRelationship: (
                id: string,
                sourceTableId: string,
                targetTableId: string,
                options?: FocusOptions
            ) =>
                focusOn(
                    { nodeIds: [sourceTableId, targetTableId], edgeId: id },
                    options
                ),
            focusOnDependency: (
                id: string,
                viewId: string,
                tableId: string,
                options?: FocusOptions
            ) => focusOn({ nodeIds: [viewId, tableId], edgeId: id }, options),
        };
    }, [fitView, store, uncoverCanvas]);
};
