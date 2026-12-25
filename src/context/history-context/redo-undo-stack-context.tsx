import { createContext } from 'react';
import type { RedoUndoAction } from './redo-undo-action';
import { emptyFn } from '@/lib/utils';

export interface RedoUndoStackContext {
    addUndoAction: (action: RedoUndoAction) => void;
    /** Moves the latest undo step to the redo stack and returns it. */
    takeUndoAction: () => RedoUndoAction | undefined;
    /** Moves the latest redo step back to the undo stack and returns it. */
    takeRedoAction: () => RedoUndoAction | undefined;
    resetRedoStack: () => void;
    resetUndoStack: () => void;
    hasRedo: boolean;
    hasUndo: boolean;
}

export const redoUndoStackContext = createContext<RedoUndoStackContext>({
    addUndoAction: emptyFn,
    takeUndoAction: emptyFn,
    takeRedoAction: emptyFn,
    resetRedoStack: emptyFn,
    resetUndoStack: emptyFn,
    hasRedo: false,
    hasUndo: false,
});
