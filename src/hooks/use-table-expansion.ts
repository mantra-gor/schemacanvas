import { useCallback } from 'react';
import { useDiagram } from './use-diagram';

export interface TableExpansionResult {
    expandAllTables: () => Promise<void>;
    collapseAllTables: () => Promise<void>;
}

/** Shows or hides the columns beyond the first ones of every table, as one undo step. */
export const useTableExpansion = (): TableExpansionResult => {
    const { updateTablesState } = useDiagram();

    const setExpanded = useCallback(
        (expanded: boolean) =>
            updateTablesState(
                (tables) =>
                    tables.map((table) =>
                        !!table.expanded === expanded
                            ? table
                            : { id: table.id, expanded }
                    ),
                { updateHistory: true }
            ),
        [updateTablesState]
    );

    return {
        expandAllTables: useCallback(() => setExpanded(true), [setExpanded]),
        collapseAllTables: useCallback(() => setExpanded(false), [setExpanded]),
    };
};
