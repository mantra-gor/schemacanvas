import { createContext } from 'react';
import { emptyFn } from '@/lib/utils';
import { EventEmitter } from 'ahooks/lib/useEventEmitter';

export type CanvasEventType = 'pan_click' | 'edit_area_name' | 'edit_note';

export type CanvasEventBase<T extends CanvasEventType, D> = {
    action: T;
    data: D;
};

export type PanClickEvent = CanvasEventBase<
    'pan_click',
    {
        x: number;
        y: number;
    }
>;

/** Asks an area node to show its name editor (from the context menu). */
export type EditAreaNameEvent = CanvasEventBase<
    'edit_area_name',
    { areaId: string }
>;

/** Asks a note node to start editing its text (from the context menu). */
export type EditNoteEvent = CanvasEventBase<'edit_note', { noteId: string }>;

export type CanvasEvent = PanClickEvent | EditAreaNameEvent | EditNoteEvent;

export interface CanvasContext {
    reorderTables: (options?: { updateHistory?: boolean }) => void;
    /** Moves the view until it shows the whole diagram. */
    showAll: (options?: { duration?: number }) => void;
    /**
     * Selects these nodes as soon as they are on the canvas (used after
     * pasting or duplicating, when the nodes do not exist yet).
     */
    requestSelection: (nodeIds: string[]) => void;
    /** Read and cleared by the canvas. */
    pendingSelectionRef: React.MutableRefObject<Set<string> | null>;
    pendingSelectionVersion: number;
    editTableModeTable: {
        tableId: string;
        fieldId?: string;
    } | null;
    setEditTableModeTable: React.Dispatch<
        React.SetStateAction<{
            tableId: string;
            fieldId?: string;
        } | null>
    >;
    openRelationshipPopover: (params: {
        relationshipId: string;
        position: { x: number; y: number };
    }) => void;
    closeRelationshipPopover: () => void;
    editRelationshipPopover: {
        relationshipId: string;
        position: { x: number; y: number };
    } | null;
    tempFloatingEdge: {
        sourceNodeId: string;
        targetNodeId?: string;
    } | null;
    startFloatingEdgeCreation: ({
        sourceNodeId,
    }: {
        sourceNodeId: string;
    }) => void;
    endFloatingEdgeCreation: () => void;
    hoveringTableId: string | null;
    setHoveringTableId: React.Dispatch<React.SetStateAction<string | null>>;
    showCreateRelationshipNode: (params: {
        sourceTableId: string;
        targetTableId: string;
        x: number;
        y: number;
    }) => void;
    hideCreateRelationshipNode: () => void;
    events: EventEmitter<CanvasEvent>;
}

export const canvasContext = createContext<CanvasContext>({
    reorderTables: emptyFn,
    showAll: emptyFn,
    requestSelection: emptyFn,
    pendingSelectionRef: { current: null },
    pendingSelectionVersion: 0,
    editTableModeTable: null,
    setEditTableModeTable: emptyFn,
    openRelationshipPopover: emptyFn,
    closeRelationshipPopover: emptyFn,
    editRelationshipPopover: null,
    tempFloatingEdge: null,
    startFloatingEdgeCreation: emptyFn,
    endFloatingEdgeCreation: emptyFn,
    hoveringTableId: null,
    setHoveringTableId: emptyFn,
    showCreateRelationshipNode: emptyFn,
    hideCreateRelationshipNode: emptyFn,
    events: new EventEmitter(),
});
