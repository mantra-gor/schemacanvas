import React, { useMemo, useRef, useState } from 'react';
import type { RedoUndoAction } from './redo-undo-action';
import type { RedoUndoStackContext } from './redo-undo-stack-context';
import { redoUndoStackContext } from './redo-undo-stack-context';

export const MAX_UNDO_STEPS = 100;

interface Stacks {
    undo: RedoUndoAction[];
    redo: RedoUndoAction[];
}

export const RedoUndoStackProvider: React.FC<React.PropsWithChildren> = ({
    children,
}) => {
    // The ref is the source of truth: several steps can be taken before React
    // renders again. The state only drives hasUndo and hasRedo.
    const stacksRef = useRef<Stacks>({ undo: [], redo: [] });
    const [stacks, setStacks] = useState<Stacks>(stacksRef.current);

    const actions = useMemo(() => {
        const update = (changes: Partial<Stacks>) => {
            stacksRef.current = { ...stacksRef.current, ...changes };
            setStacks(stacksRef.current);
        };

        return {
            addUndoAction: (action) => {
                update({
                    undo: [...stacksRef.current.undo, action].slice(
                        -MAX_UNDO_STEPS
                    ),
                });
            },
            takeUndoAction: () => {
                const { undo, redo } = stacksRef.current;
                const action = undo.at(-1);
                if (action) {
                    update({
                        undo: undo.slice(0, -1),
                        redo: [...redo, action],
                    });
                }
                return action;
            },
            takeRedoAction: () => {
                const { undo, redo } = stacksRef.current;
                const action = redo.at(-1);
                if (action) {
                    update({
                        undo: [...undo, action],
                        redo: redo.slice(0, -1),
                    });
                }
                return action;
            },
            resetRedoStack: () => {
                if (stacksRef.current.redo.length > 0) {
                    update({ redo: [] });
                }
            },
            resetUndoStack: () => {
                if (stacksRef.current.undo.length > 0) {
                    update({ undo: [] });
                }
            },
        } satisfies Partial<RedoUndoStackContext>;
    }, []);

    const value = useMemo(
        (): RedoUndoStackContext => ({
            ...actions,
            hasUndo: stacks.undo.length > 0,
            hasRedo: stacks.redo.length > 0,
        }),
        [actions, stacks]
    );

    return (
        <redoUndoStackContext.Provider value={value}>
            {children}
        </redoUndoStackContext.Provider>
    );
};
