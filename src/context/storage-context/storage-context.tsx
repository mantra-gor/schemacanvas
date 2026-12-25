import { createContext } from 'react';
import type { Diagram } from '@/lib/domain/diagram';
import { emptyFn } from '@/lib/utils';
import type { EditorConfig } from '@/lib/domain/config';
import type { DiagramFilter } from '@/lib/domain/diagram-filter/diagram-filter';
import type { DiagramAttributes, DiagramChanges } from './diagram-changes';

export interface DiagramReadOptions {
    includeTables?: boolean;
    includeRelationships?: boolean;
    includeDependencies?: boolean;
    includeAreas?: boolean;
    includeCustomTypes?: boolean;
    includeNotes?: boolean;
}

export const completeDiagram: DiagramReadOptions = {
    includeTables: true,
    includeRelationships: true,
    includeDependencies: true,
    includeAreas: true,
    includeCustomTypes: true,
    includeNotes: true,
};

export interface DiagramSummary extends Pick<
    Diagram,
    | 'id'
    | 'name'
    | 'databaseType'
    | 'databaseEdition'
    | 'createdAt'
    | 'updatedAt'
> {
    tableCount: number;
}

export interface StorageContext {
    // Config operations
    getConfig: () => Promise<EditorConfig>;
    updateConfig: (config: Partial<EditorConfig>) => Promise<void>;

    // Diagram filter operations
    getDiagramFilter: (diagramId: string) => Promise<DiagramFilter | undefined>;
    updateDiagramFilter: (
        diagramId: string,
        filter: DiagramFilter
    ) => Promise<void>;

    // Diagram operations
    addDiagram: (params: {
        diagram: Diagram;
        filter?: DiagramFilter;
    }) => Promise<void>;
    listDiagrams: (options?: DiagramReadOptions) => Promise<Diagram[]>;
    /** Most recently changed first, without loading diagram contents. */
    listDiagramSummaries: () => Promise<DiagramSummary[]>;
    getDiagram: (
        id: string,
        options?: DiagramReadOptions
    ) => Promise<Diagram | undefined>;
    updateDiagram: (params: {
        id: string;
        attributes: DiagramAttributes;
    }) => Promise<void>;
    /** Resolves with the id of the copy. */
    duplicateDiagram: (id: string, name: string) => Promise<string>;
    deleteDiagram: (id: string) => Promise<void>;

    // Autosave. Neither rejects: failures show up in useSaveStatus(), and the
    // changes are kept and retried.
    saveDiagramChanges: (
        diagramId: string,
        changes: DiagramChanges
    ) => Promise<void>;
    flushDiagramChanges: () => Promise<void>;
}

export const storageInitialValue: StorageContext = {
    getConfig: emptyFn,
    updateConfig: emptyFn,

    getDiagramFilter: emptyFn,
    updateDiagramFilter: emptyFn,

    addDiagram: emptyFn,
    listDiagrams: emptyFn,
    listDiagramSummaries: emptyFn,
    getDiagram: emptyFn,
    updateDiagram: emptyFn,
    duplicateDiagram: emptyFn,
    deleteDiagram: emptyFn,

    saveDiagramChanges: emptyFn,
    flushDiagramChanges: emptyFn,
};

export const storageContext =
    createContext<StorageContext>(storageInitialValue);
