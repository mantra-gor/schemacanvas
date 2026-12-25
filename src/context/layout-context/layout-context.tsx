import { emptyFn } from '@/lib/utils';
import { createContext } from 'react';

/** Something in the diagram that the inspector can show. */
export interface InspectedObject {
    kind:
        | 'table'
        | 'relationship'
        | 'dependency'
        | 'area'
        | 'note'
        | 'customType';
    id: string;
}

/** The explorer lists what is in the diagram, or shows it as code. */
export type ExplorerTab = 'objects' | 'code';

export interface LayoutContext {
    isExplorerOpen: boolean;
    explorerTab: ExplorerTab;
    /** Opens the panel on the left, on this tab if one is given. */
    showExplorer: (tab?: ExplorerTab) => void;
    hideExplorer: () => void;
    toggleExplorer: () => void;
    /** Opens the list of objects and puts the cursor into its search field. */
    searchObjects: () => void;
    /** Goes up by one with every call of `searchObjects`. */
    searchRequests: number;

    isInspectorOpen: boolean;
    /** Undefined: nothing is selected, the inspector is about the diagram. */
    inspected: InspectedObject | undefined;
    /** Shows an object in the panel on the right, and opens the panel. */
    inspect: (object: InspectedObject) => void;
    /**
     * Shows an object without opening the panel: what is selected on the
     * canvas changes often, and a panel should not appear by itself.
     */
    followSelection: (object: InspectedObject | undefined) => void;
    showInspector: () => void;
    hideInspector: () => void;
    toggleInspector: () => void;

    /** Phones show the panels on top of the canvas. This uncovers it. */
    uncoverCanvas: () => void;

    isEditingDiagramName: boolean;
    setIsEditingDiagramName: (isEditing: boolean) => void;
}

export const layoutContext = createContext<LayoutContext>({
    isExplorerOpen: false,
    explorerTab: 'objects',
    showExplorer: emptyFn,
    hideExplorer: emptyFn,
    toggleExplorer: emptyFn,
    searchObjects: emptyFn,
    searchRequests: 0,

    isInspectorOpen: false,
    inspected: undefined,
    inspect: emptyFn,
    followSelection: emptyFn,
    showInspector: emptyFn,
    hideInspector: emptyFn,
    toggleInspector: emptyFn,

    uncoverCanvas: emptyFn,

    isEditingDiagramName: false,
    setIsEditingDiagramName: emptyFn,
});
