import {
    createContext,
    useCallback,
    useContext,
    useLayoutEffect,
    useRef,
} from 'react';
import { DatabaseType } from '@/lib/domain/database-type';
import type { DBTable } from '@/lib/domain/db-table';
import { emptyFn } from '@/lib/utils';

/**
 * What table fields and edges need from the editor. Kept separate from the
 * chart and canvas contexts, which change on every edit or hover, so that a
 * change re-renders only the nodes whose own data changed.
 */
export interface CanvasNodeContextValue {
    readonly: boolean;
    databaseType: DatabaseType;
    showFieldAttributes: boolean;
    showCardinality: boolean;
    highlightedCustomTypeName?: string;
    hasDiff: boolean;
    updateTable: (id: string, table: Partial<DBTable>) => void;
    enterEditTableMode: (tableId: string, fieldId?: string) => void;
    inspectTable: (tableId: string) => void;
    openRelationshipPopover: (params: {
        relationshipId: string;
        position: { x: number; y: number };
    }) => void;
    inspectDependency: (dependencyId: string) => void;
}

export const canvasNodeContext = createContext<CanvasNodeContextValue>({
    readonly: true,
    databaseType: DatabaseType.GENERIC,
    showFieldAttributes: true,
    showCardinality: true,
    hasDiff: false,
    updateTable: emptyFn,
    enterEditTableMode: emptyFn,
    inspectTable: emptyFn,
    openRelationshipPopover: emptyFn,
    inspectDependency: emptyFn,
});

export const useCanvasNode = () => useContext(canvasNodeContext);

/** A callback with a stable identity that always calls the latest `fn`. */
export const useStableCallback = <A extends unknown[], R>(
    fn: (...args: A) => R
): ((...args: A) => R) => {
    const ref = useRef(fn);
    useLayoutEffect(() => {
        ref.current = fn;
    });
    return useCallback((...args: A) => ref.current(...args), []);
};
