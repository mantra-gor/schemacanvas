import React, { useCallback, useMemo } from 'react';
import type { HistoryContext } from './history-context';
import { historyContext } from './history-context';
import { useDiagram } from '@/hooks/use-diagram';
import { useRedoUndoStack } from '@/hooks/use-redo-undo-stack';

export const HistoryProvider: React.FC<React.PropsWithChildren> = ({
    children,
}) => {
    const { takeUndoAction, takeRedoAction, hasRedo, hasUndo } =
        useRedoUndoStack();
    const { applyHistoryAction, readonly } = useDiagram();

    const undo = useCallback(() => {
        const action = readonly ? undefined : takeUndoAction();
        if (action) {
            void applyHistoryAction(action, 'undo');
        }
    }, [readonly, takeUndoAction, applyHistoryAction]);

    const redo = useCallback(() => {
        const action = readonly ? undefined : takeRedoAction();
        if (action) {
            void applyHistoryAction(action, 'redo');
        }
    }, [readonly, takeRedoAction, applyHistoryAction]);

    const value = useMemo(
        (): HistoryContext => ({ undo, redo, hasRedo, hasUndo }),
        [undo, redo, hasRedo, hasUndo]
    );

    return (
        <historyContext.Provider value={value}>
            {children}
        </historyContext.Provider>
    );
};
