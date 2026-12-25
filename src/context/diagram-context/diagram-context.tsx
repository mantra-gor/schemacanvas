import { createContext } from 'react';
import type { DBTable } from '@/lib/domain/db-table';
import { emptyFn } from '@/lib/utils';
import { DatabaseType } from '@/lib/domain/database-type';
import type { DBField } from '@/lib/domain/db-field';
import type { DBIndex } from '@/lib/domain/db-index';
import type { DBCheckConstraint } from '@/lib/domain/db-check-constraint';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import type { Diagram } from '@/lib/domain/diagram';
import type { DBSchema } from '@/lib/domain/db-schema';
import type { DBDependency } from '@/lib/domain/db-dependency';
import { EventEmitter } from 'ahooks/lib/useEventEmitter';
import type { Area } from '@/lib/domain/area';
import type { DBCustomType } from '@/lib/domain/db-custom-type';
import type { Note } from '@/lib/domain/note';
import type { RedoUndoAction } from '../history-context/redo-undo-action';
import type { PatchDirection } from './diagram-state';

export type DiagramEventType =
    | 'add_tables'
    | 'update_table'
    | 'remove_tables'
    | 'add_field'
    | 'remove_field'
    | 'load_diagram';

export type DiagramEventBase<T extends DiagramEventType, D> = {
    action: T;
    data: D;
};

export type CreateTableEvent = DiagramEventBase<
    'add_tables',
    { tables: DBTable[] }
>;

export type UpdateTableEvent = DiagramEventBase<
    'update_table',
    { id: string; table: Partial<DBTable> }
>;

export type RemoveTableEvent = DiagramEventBase<
    'remove_tables',
    { tableIds: string[] }
>;

export type AddFieldEvent = DiagramEventBase<
    'add_field',
    { tableId: string; field: DBField; fields: DBField[] }
>;

export type RemoveFieldEvent = DiagramEventBase<
    'remove_field',
    { tableId: string; fieldId: string; fields: DBField[] }
>;

export type LoadDiagramEvent = DiagramEventBase<
    'load_diagram',
    { diagram: Diagram }
>;

export type DiagramEvent =
    | CreateTableEvent
    | UpdateTableEvent
    | RemoveTableEvent
    | AddFieldEvent
    | RemoveFieldEvent
    | LoadDiagramEvent;

export interface DiagramElements {
    tables?: DBTable[];
    relationships?: DBRelationship[];
    dependencies?: DBDependency[];
    areas?: Area[];
    notes?: Note[];
    customTypes?: DBCustomType[];
}

export interface DiagramElementIds {
    tableIds?: string[];
    relationshipIds?: string[];
    dependencyIds?: string[];
    areaIds?: string[];
    noteIds?: string[];
}

export interface DiagramContext {
    // Mixed-type batch operations. Each call is exactly one undo step.
    // In general, all changes made in one synchronous task share an undo step.
    addDiagramElements: (
        elements: DiagramElements,
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    /** Also removes relationships/dependencies attached to removed tables. */
    removeDiagramElements: (
        ids: DiagramElementIds,
        options?: { updateHistory: boolean }
    ) => Promise<void>;

    diagramId: string;
    diagramName: string;
    databaseType: DatabaseType;
    tables: DBTable[];
    schemas: DBSchema[];
    relationships: DBRelationship[];
    dependencies: DBDependency[];
    areas: Area[];
    customTypes: DBCustomType[];
    notes: Note[];
    /** The diagram as stored: without what the preview of an edit adds */
    currentDiagram: Diagram;
    events: EventEmitter<DiagramEvent>;
    readonly?: boolean;

    highlightedCustomType?: DBCustomType;
    highlightCustomTypeId: (id?: string) => void;

    /** Applies or reverts one undo step. Use useHistory() to undo and redo. */
    applyHistoryAction: (
        action: RedoUndoAction,
        direction: PatchDirection
    ) => Promise<void>;

    // General operations
    updateDiagramName: (
        name: string,
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    loadDiagram: (diagramId: string) => Promise<Diagram | undefined>;
    loadDiagramFromData: (diagram: Diagram) => void;
    /** Ends the preview of a DBML edit: shows the diagram as it is stored. */
    discardPreview: () => void;
    /** Manual save: stores everything that is pending, then updates the time. */
    updateDiagramUpdatedAt: () => Promise<void>;
    clearDiagramData: () => Promise<void>;
    deleteDiagram: () => Promise<void>;
    /**
     * Replaces the content of the open diagram, as one undo step, and ends a
     * preview. Does nothing when another diagram is open by now.
     */
    updateDiagramData: (diagram: Diagram) => Promise<void>;

    // Table operations
    createTable: (
        attributes?: Partial<Omit<DBTable, 'id'>>
    ) => Promise<DBTable>;
    addTables: (
        tables: DBTable[],
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    getTable: (id: string) => DBTable | null;
    removeTable: (
        id: string,
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    removeTables: (
        ids: string[],
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    updateTable: (
        id: string,
        table: Partial<DBTable>,
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    updateTablesState: (
        updateFn: (tables: DBTable[]) => PartialExcept<DBTable, 'id'>[],
        options?: { updateHistory: boolean; forceOverride?: boolean }
    ) => Promise<void>;

    // Field operations
    getField: (tableId: string, fieldId: string) => DBField | null;
    updateField: (
        tableId: string,
        fieldId: string,
        field: Partial<DBField>,
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    removeField: (
        tableId: string,
        fieldId: string,
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    createField: (tableId: string) => Promise<DBField>;
    addField: (
        tableId: string,
        field: DBField,
        options?: { updateHistory: boolean }
    ) => Promise<void>;

    // Index operations
    createIndex: (tableId: string) => Promise<DBIndex>;
    addIndex: (
        tableId: string,
        index: DBIndex,
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    removeIndex: (
        tableId: string,
        indexId: string,
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    updateIndex: (
        tableId: string,
        indexId: string,
        index: Partial<DBIndex>,
        options?: { updateHistory: boolean }
    ) => Promise<void>;

    // Check constraint operations
    createCheckConstraint: (tableId: string) => Promise<DBCheckConstraint>;
    addCheckConstraint: (
        tableId: string,
        constraint: DBCheckConstraint,
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    removeCheckConstraint: (
        tableId: string,
        constraintId: string,
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    updateCheckConstraint: (
        tableId: string,
        constraintId: string,
        constraint: Partial<DBCheckConstraint>,
        options?: { updateHistory: boolean }
    ) => Promise<void>;

    // Relationship operations
    createRelationship: (params: {
        sourceTableId: string;
        targetTableId: string;
        sourceFieldId: string;
        targetFieldId: string;
    }) => Promise<DBRelationship>;
    addRelationship: (
        relationship: DBRelationship,
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    addRelationships: (
        relationships: DBRelationship[],
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    getRelationship: (id: string) => DBRelationship | null;
    removeRelationships: (
        ids: string[],
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    updateRelationship: (
        id: string,
        relationship: Partial<DBRelationship>,
        options?: { updateHistory: boolean }
    ) => Promise<void>;

    // Dependency operations
    createDependency: (params: {
        tableId: string;
        dependentTableId: string;
    }) => Promise<DBDependency>;
    addDependencies: (
        dependencies: DBDependency[],
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    getDependency: (id: string) => DBDependency | null;
    removeDependency: (
        id: string,
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    removeDependencies: (
        ids: string[],
        options?: { updateHistory: boolean }
    ) => Promise<void>;

    // Area operations
    createArea: (attributes?: Partial<Omit<Area, 'id'>>) => Promise<Area>;
    addAreas: (
        areas: Area[],
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    getArea: (id: string) => Area | null;
    removeArea: (
        id: string,
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    removeAreas: (
        ids: string[],
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    updateArea: (
        id: string,
        area: Partial<Area>,
        options?: { updateHistory: boolean }
    ) => Promise<void>;

    // Note operations
    createNote: (attributes?: Partial<Omit<Note, 'id'>>) => Promise<Note>;
    addNotes: (
        notes: Note[],
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    getNote: (id: string) => Note | null;
    removeNote: (
        id: string,
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    removeNotes: (
        ids: string[],
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    updateNote: (
        id: string,
        note: Partial<Note>,
        options?: { updateHistory: boolean }
    ) => Promise<void>;

    // Custom type operations
    createCustomType: (
        attributes?: Partial<Omit<DBCustomType, 'id'>>
    ) => Promise<DBCustomType>;
    addCustomTypes: (
        customTypes: DBCustomType[],
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    getCustomType: (id: string) => DBCustomType | null;
    removeCustomType: (
        id: string,
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    removeCustomTypes: (
        ids: string[],
        options?: { updateHistory: boolean }
    ) => Promise<void>;
    updateCustomType: (
        id: string,
        customType: Partial<DBCustomType>,
        options?: { updateHistory: boolean }
    ) => Promise<void>;
}

export const diagramContext = createContext<DiagramContext>({
    addDiagramElements: emptyFn,
    removeDiagramElements: emptyFn,
    databaseType: DatabaseType.GENERIC,
    diagramName: '',
    diagramId: '',
    tables: [],
    relationships: [],
    dependencies: [],
    areas: [],
    customTypes: [],
    notes: [],
    schemas: [],
    highlightCustomTypeId: emptyFn,
    currentDiagram: {
        id: '',
        name: '',
        databaseType: DatabaseType.GENERIC,
        createdAt: new Date(),
        updatedAt: new Date(),
    },
    events: new EventEmitter(),

    // General operations
    applyHistoryAction: emptyFn,
    updateDiagramName: emptyFn,
    updateDiagramUpdatedAt: emptyFn,
    loadDiagram: emptyFn,
    loadDiagramFromData: emptyFn,
    discardPreview: emptyFn,
    clearDiagramData: emptyFn,
    deleteDiagram: emptyFn,
    updateDiagramData: emptyFn,

    // Table operations
    createTable: emptyFn,
    getTable: emptyFn,
    addTables: emptyFn,
    removeTable: emptyFn,
    removeTables: emptyFn,
    updateTable: emptyFn,
    updateTablesState: emptyFn,

    // Field operations
    updateField: emptyFn,
    removeField: emptyFn,
    createField: emptyFn,
    addField: emptyFn,
    getField: emptyFn,

    // Index operations
    createIndex: emptyFn,
    addIndex: emptyFn,
    removeIndex: emptyFn,
    updateIndex: emptyFn,

    // Check constraint operations
    createCheckConstraint: emptyFn,
    addCheckConstraint: emptyFn,
    removeCheckConstraint: emptyFn,
    updateCheckConstraint: emptyFn,

    // Relationship operations
    createRelationship: emptyFn,
    addRelationship: emptyFn,
    getRelationship: emptyFn,
    updateRelationship: emptyFn,
    removeRelationships: emptyFn,
    addRelationships: emptyFn,

    // Dependency operations
    createDependency: emptyFn,
    getDependency: emptyFn,
    removeDependency: emptyFn,
    removeDependencies: emptyFn,
    addDependencies: emptyFn,

    // Area operations
    createArea: emptyFn,
    addAreas: emptyFn,
    getArea: emptyFn,
    removeArea: emptyFn,
    removeAreas: emptyFn,
    updateArea: emptyFn,

    // Note operations
    createNote: emptyFn,
    addNotes: emptyFn,
    getNote: emptyFn,
    removeNote: emptyFn,
    removeNotes: emptyFn,
    updateNote: emptyFn,

    // Custom type operations
    createCustomType: emptyFn,
    addCustomTypes: emptyFn,
    getCustomType: emptyFn,
    removeCustomType: emptyFn,
    removeCustomTypes: emptyFn,
    updateCustomType: emptyFn,
});
