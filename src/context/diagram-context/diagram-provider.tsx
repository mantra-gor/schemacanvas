import React, { useCallback, useMemo, useRef, useState } from 'react';
import type { DBTable } from '@/lib/domain/db-table';
import { generateId } from '@/lib/utils';
import {
    defaultNoteColor,
    defaultTableColor,
    randomColor,
    viewColor,
} from '@/lib/colors';
import type { DiagramContext, DiagramEvent } from './diagram-context';
import { diagramContext } from './diagram-context';
import { DatabaseType } from '@/lib/domain/database-type';
import type { DBField } from '@/lib/domain/db-field';
import {
    getTableIndexesWithPrimaryKey,
    type DBIndex,
} from '@/lib/domain/db-index';
import type { DBCheckConstraint } from '@/lib/domain/db-check-constraint';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import { useStorage } from '@/hooks/use-storage';
import { useRedoUndoStack } from '@/hooks/use-redo-undo-stack';
import type { Diagram } from '@/lib/domain/diagram';
import type { DBSchema } from '@/lib/domain/db-schema';
import {
    databasesWithSchemas,
    schemaNameToSchemaId,
} from '@/lib/domain/db-schema';
import { defaultSchemas } from '@/lib/data/default-schemas';
import { useEventEmitter } from 'ahooks';
import type { DBDependency } from '@/lib/domain/db-dependency';
import type { Area } from '@/lib/domain/area';
import type { Note } from '@/lib/domain/note';
import { completeDiagram } from '../storage-context/storage-context';
import type {
    DiagramCollectionName,
    DiagramEntity,
} from '../storage-context/diagram-changes';
import { saveStatusStore } from '../storage-context/save-status-store';
import { useDiff } from '../diff-context/use-diff';
import type { DiffCalculatedEvent } from '../diff-context/diff-context';
import {
    DBCustomTypeKind,
    type DBCustomType,
    renameCustomType,
} from '@/lib/domain/db-custom-type';
import { getDefaultPrimaryKeyType } from '@/lib/data/data-types/data-types';
import type { DiagramPatch, DiagramState } from './diagram-state';
import {
    addElements,
    applyDiagramPatch,
    diffDiagram,
    patchToChanges,
    patchToEvents,
    removeElements,
    toDiagramState,
} from './diagram-state';

export interface DiagramProviderProps {
    diagram?: Diagram;
    readonly?: boolean;
}

interface MutationOptions {
    updateHistory: boolean;
}

type DiagramUpdate = (diagram: DiagramState) => DiagramState;

const createEmptyDiagram = (): DiagramState =>
    toDiagramState({
        id: '',
        name: '',
        databaseType: DatabaseType.GENERIC,
        createdAt: new Date(),
        updatedAt: new Date(),
    });

// Other tabs compare this date to notice changes, so it has to move forward
// even when two edits happen within the same millisecond.
const nextUpdatedAt = (previous: Date): Date =>
    new Date(Math.max(Date.now(), previous.getTime() + 1));

const updateById = <T extends DiagramEntity>(
    items: T[],
    id: string,
    attributes: Partial<T>
): T[] =>
    items.map((item) => (item.id === id ? { ...item, ...attributes } : item));

const uniqueName = (
    prefix: string,
    firstNumber: number,
    usedNames: (string | undefined | null)[]
): string => {
    const used = new Set(usedNames);
    let number = firstNumber;
    while (used.has(`${prefix}${number}`)) {
        number++;
    }
    return `${prefix}${number}`;
};

/** True when the column alone identifies a row, so its values never repeat */
const isKeyField = (table: DBTable | undefined, fieldId: string): boolean => {
    const keys = table
        ? [
              table.fields.filter((f) => f.primaryKey).map((f) => f.id),
              ...table.fields.filter((f) => f.unique).map((f) => [f.id]),
              ...table.indexes.filter((i) => i.unique).map((i) => i.fieldIds),
          ]
        : [];
    return keys.some((ids) => ids.length === 1 && ids[0] === fieldId);
};

const withPrimaryKeyIndex = (table: DBTable): DBTable => ({
    ...table,
    indexes: getTableIndexesWithPrimaryKey({ table }),
});

const removeFieldFromTable = (table: DBTable, fieldId: string): DBTable =>
    withPrimaryKeyIndex({
        ...table,
        fields: table.fields.filter((field) => field.id !== fieldId),
        indexes: table.indexes
            .map((index) =>
                index.fieldIds.includes(fieldId)
                    ? {
                          ...index,
                          fieldIds: index.fieldIds.filter(
                              (id) => id !== fieldId
                          ),
                      }
                    : index
            )
            .filter(
                (index, i) =>
                    index.fieldIds.length > 0 ||
                    table.indexes[i].fieldIds.length === 0
            ),
    });

const updateTables = (
    diagram: DiagramState,
    updateFn: Parameters<DiagramContext['updateTablesState']>[0],
    forceOverride: boolean | undefined
): DiagramState => {
    const updatedTables = updateFn(diagram.tables);
    const updatedById = new Map(
        updatedTables.map((table) => [table.id, table])
    );
    const removedIds = diagram.tables
        .filter((table) => !updatedById.has(table.id))
        .map((table) => table.id);

    return removeElements(
        {
            ...diagram,
            tables: forceOverride
                ? (updatedTables as DBTable[])
                : diagram.tables.map((table) => ({
                      ...table,
                      ...updatedById.get(table.id),
                  })),
        },
        { tables: removedIds }
    );
};

export const DiagramProvider: React.FC<
    React.PropsWithChildren<DiagramProviderProps>
> = ({ children, diagram: initialDiagram, readonly: readonlyProp }) => {
    const { hasDiff, isEditPending, resetDiff, events: diffEvents } = useDiff();
    const storage = useStorage();
    const events = useEventEmitter<DiagramEvent>();
    const { addUndoAction, resetRedoStack, resetUndoStack } =
        useRedoUndoStack();

    const readonly = readonlyProp ?? (hasDiff || isEditPending);

    const [diagram, setDiagram] = useState<DiagramState>(() =>
        initialDiagram ? toDiagramState(initialDiagram) : createEmptyDiagram()
    );
    // The diagram as it should be stored. Edits start from here rather than
    // from rendered state, so several edits made before React renders again
    // build on each other. While a diff is displayed, `diagram` also contains
    // the proposed additions and this does not.
    const committedRef = useRef<DiagramState>(diagram);

    const [highlightedCustomTypeId, setHighlightedCustomTypeId] =
        useState<string>();

    const diffCalculatedHandler = useCallback((event: DiffCalculatedEvent) => {
        const { tablesToAdd, fieldsToAdd, relationshipsToAdd, areasToAdd } =
            event.data;
        setDiagram((diagram) => ({
            ...diagram,
            tables: [...diagram.tables, ...(tablesToAdd ?? [])].map((table) => {
                const fields = fieldsToAdd.get(table.id);
                return fields
                    ? { ...table, fields: [...table.fields, ...fields] }
                    : table;
            }),
            relationships: [
                ...diagram.relationships,
                ...(relationshipsToAdd ?? []),
            ],
            areas: [...diagram.areas, ...(areasToAdd ?? [])],
        }));
    }, []);

    diffEvents.useSubscription(diffCalculatedHandler);

    const discardPreview: DiagramContext['discardPreview'] = useCallback(() => {
        resetDiff();
        setDiagram(committedRef.current);
    }, [resetDiff]);

    // Patches of the edits made in the current synchronous task. One gesture
    // can call several actions (dragging an area moves the area and its
    // tables), and undoing must revert all of them together.
    const currentStepRef = useRef<{
        patches: DiagramPatch[];
        isRecorded: boolean;
    } | null>(null);

    const recordStep = useCallback(
        (patch: DiagramPatch, { updateHistory }: MutationOptions) => {
            if (!currentStepRef.current) {
                currentStepRef.current = { patches: [], isRecorded: false };
                queueMicrotask(() => {
                    currentStepRef.current = null;
                });
            }

            const step = currentStepRef.current;
            step.patches.push(patch);

            if (updateHistory && !step.isRecorded) {
                step.isRecorded = true;
                addUndoAction({ patches: step.patches });
                resetRedoStack();
            }
        },
        [addUndoAction, resetRedoStack]
    );

    const resetHistory = useCallback(() => {
        currentStepRef.current = null;
        resetRedoStack();
        resetUndoStack();
    }, [resetRedoStack, resetUndoStack]);

    /** Shows a new version of the diagram and stores what changed. */
    const commit = useCallback(
        async (
            update: DiagramState,
            patch: DiagramPatch,
            diagramEvents: DiagramEvent[]
        ) => {
            const next = {
                ...update,
                updatedAt: nextUpdatedAt(committedRef.current.updatedAt),
            };
            committedRef.current = next;
            setDiagram(next);

            const saved = next.id
                ? storage.saveDiagramChanges(
                      next.id,
                      patchToChanges(patch, next)
                  )
                : undefined;

            // Listeners look up the canvas node of an added table, which
            // exists only after the table was rendered.
            const isAddition = (event: DiagramEvent) =>
                event.action === 'add_tables';
            diagramEvents
                .filter((event) => !isAddition(event))
                .forEach((event) => events.emit(event));
            await saved;
            diagramEvents
                .filter(isAddition)
                .forEach((event) => events.emit(event));
        },
        [storage, events]
    );

    const mutate = useCallback(
        async (
            update: DiagramUpdate,
            options: MutationOptions = { updateHistory: true },
            isCanvasUpdate = false
        ): Promise<void> => {
            if (readonly) {
                setDiagram(update);
                return;
            }

            const next = update(committedRef.current);
            const patch = diffDiagram(committedRef.current, next);
            if (patch) {
                recordStep(patch, options);
                await commit(
                    next,
                    patch,
                    // The canvas already knows what it changed itself.
                    patchToEvents(patch, next).filter(
                        (event) =>
                            !isCanvasUpdate || event.action !== 'update_table'
                    )
                );
            }
        },
        [readonly, recordStep, commit]
    );

    const applyHistoryAction: DiagramContext['applyHistoryAction'] =
        useCallback(
            async ({ patches }, direction) => {
                currentStepRef.current = null;

                const ordered =
                    direction === 'undo' ? [...patches].reverse() : patches;
                const next = ordered.reduce(
                    (state, patch) =>
                        applyDiagramPatch(state, patch, direction),
                    committedRef.current
                );
                const patch = diffDiagram(committedRef.current, next);
                if (patch) {
                    await commit(next, patch, patchToEvents(patch, next));
                }
            },
            [commit]
        );

    const loadDiagramFromData: DiagramContext['loadDiagramFromData'] =
        useCallback(
            (diagram) => {
                const previous = committedRef.current;
                const next = toDiagramState(diagram);
                committedRef.current = next;
                discardPreview();

                if (previous.id !== next.id) {
                    setHighlightedCustomTypeId(undefined);
                }
                // Undo steps only fit the content they were recorded on.
                if (previous.id !== next.id || diffDiagram(previous, next)) {
                    resetHistory();
                }

                events.emit({ action: 'load_diagram', data: { diagram } });
            },
            [events, resetHistory, discardPreview]
        );

    const latestLoadRef = useRef(0);

    const loadDiagram: DiagramContext['loadDiagram'] = useCallback(
        async (diagramId) => {
            const load = ++latestLoadRef.current;
            const diagram = await storage.getDiagram(
                diagramId,
                completeDiagram
            );

            // A slow load must not replace a diagram opened after it.
            if (diagram && load === latestLoadRef.current) {
                loadDiagramFromData(diagram);
                saveStatusStore.setLastSavedAt(diagram.updatedAt);
            }

            return diagram;
        },
        [storage, loadDiagramFromData]
    );

    const updateDiagramData: DiagramContext['updateDiagramData'] = useCallback(
        async (diagram) => {
            const previous = committedRef.current;
            if (diagram.id !== previous.id) {
                // Another diagram was opened in the meantime
                return;
            }

            discardPreview();
            const next = toDiagramState(diagram);
            const patch = diffDiagram(previous, next);
            if (patch) {
                recordStep(patch, { updateHistory: true });
                await commit(next, patch, [
                    { action: 'load_diagram', data: { diagram: next } },
                ]);
            }
        },
        [discardPreview, recordStep, commit]
    );

    const deleteDiagram: DiagramContext['deleteDiagram'] =
        useCallback(async () => {
            const { id } = committedRef.current;
            committedRef.current = createEmptyDiagram();
            discardPreview();
            resetHistory();
            await storage.deleteDiagram(id);
        }, [storage, resetHistory, discardPreview]);

    const updateDiagramUpdatedAt: DiagramContext['updateDiagramUpdatedAt'] =
        useCallback(async () => {
            if (readonly || !committedRef.current.id) {
                return;
            }

            await storage.flushDiagramChanges();

            const updatedAt = nextUpdatedAt(committedRef.current.updatedAt);
            committedRef.current = { ...committedRef.current, updatedAt };
            setDiagram(committedRef.current);
            await storage.saveDiagramChanges(committedRef.current.id, {
                attributes: { updatedAt },
                put: {},
                remove: {},
            });
        }, [readonly, storage]);

    const getters = useMemo(() => {
        const getTable: DiagramContext['getTable'] = (id) =>
            diagram.tables.find((table) => table.id === id) ?? null;

        return {
            getTable,
            getField: (tableId, fieldId) =>
                getTable(tableId)?.fields.find((f) => f.id === fieldId) ?? null,
        } satisfies Partial<DiagramContext>;
    }, [diagram.tables]);

    const getRelationship: DiagramContext['getRelationship'] = useCallback(
        (id) => diagram.relationships.find((r) => r.id === id) ?? null,
        [diagram.relationships]
    );

    const getDependency: DiagramContext['getDependency'] = useCallback(
        (id) => diagram.dependencies.find((d) => d.id === id) ?? null,
        [diagram.dependencies]
    );

    const getArea: DiagramContext['getArea'] = useCallback(
        (id) => diagram.areas.find((area) => area.id === id) ?? null,
        [diagram.areas]
    );

    const getNote: DiagramContext['getNote'] = useCallback(
        (id) => diagram.notes.find((note) => note.id === id) ?? null,
        [diagram.notes]
    );

    const getCustomType: DiagramContext['getCustomType'] = useCallback(
        (id) => diagram.customTypes.find((type) => type.id === id) ?? null,
        [diagram.customTypes]
    );

    const actions = useMemo(() => {
        const add =
            <T,>(name: DiagramCollectionName) =>
            (items: T[], options?: MutationOptions) =>
                mutate(
                    (diagram) => addElements(diagram, { [name]: items }),
                    options
                );

        const remove =
            (name: DiagramCollectionName) =>
            (ids: string[], options?: MutationOptions) =>
                mutate(
                    (diagram) => removeElements(diagram, { [name]: ids }),
                    options
                );

        const changeTable = (
            id: string,
            change: (table: DBTable) => DBTable,
            options?: MutationOptions
        ) =>
            mutate(
                (diagram) => ({
                    ...diagram,
                    tables: diagram.tables.map((table) =>
                        table.id === id ? change(table) : table
                    ),
                }),
                options
            );

        const findTable = (id: string) =>
            committedRef.current.tables.find((table) => table.id === id);

        // Table operations
        const addTables: DiagramContext['addTables'] = add<DBTable>('tables');
        const removeTables: DiagramContext['removeTables'] = remove('tables');

        const createTable: DiagramContext['createTable'] = async (
            attributes
        ) => {
            const { tables, databaseType } = committedRef.current;
            const isView = attributes?.isView ?? false;
            const sameKind = tables.filter((t) => !!t.isView === isView);
            const table = withPrimaryKeyIndex({
                id: generateId(),
                name: uniqueName(
                    isView ? 'view_' : 'table_',
                    sameKind.length + 1,
                    tables.map((t) => t.name)
                ),
                x: 0,
                y: 0,
                fields: [
                    {
                        id: generateId(),
                        name: 'id',
                        type: getDefaultPrimaryKeyType(databaseType),
                        unique: true,
                        nullable: false,
                        primaryKey: true,
                        createdAt: Date.now(),
                    },
                ],
                indexes: [],
                color: isView ? viewColor : defaultTableColor,
                createdAt: Date.now(),
                isView: false,
                order: tables.length,
                ...attributes,
                schema: attributes?.schema ?? defaultSchemas[databaseType],
            });

            await addTables([table]);

            return table;
        };

        // Field operations
        const addField: DiagramContext['addField'] = (
            tableId,
            field,
            options
        ) =>
            changeTable(
                tableId,
                (table) => {
                    if (table.fields.some((f) => f.id === field.id)) {
                        return table;
                    }
                    const updated = {
                        ...table,
                        fields: [...table.fields, field],
                    };
                    return field.primaryKey
                        ? withPrimaryKeyIndex(updated)
                        : updated;
                },
                options
            );

        const createField: DiagramContext['createField'] = async (tableId) => {
            const fields = findTable(tableId)?.fields ?? [];
            const field: DBField = {
                id: generateId(),
                name: uniqueName(
                    'field_',
                    fields.length + 1,
                    fields.map((f) => f.name)
                ),
                type: getDefaultPrimaryKeyType(
                    committedRef.current.databaseType
                ),
                unique: false,
                nullable: true,
                primaryKey: false,
                createdAt: Date.now(),
            };

            await addField(tableId, field);

            return field;
        };

        const updateField: DiagramContext['updateField'] = (
            tableId,
            fieldId,
            field,
            options
        ) =>
            changeTable(
                tableId,
                (table) =>
                    withPrimaryKeyIndex({
                        ...table,
                        fields: updateById(table.fields, fieldId, field),
                    }),
                options
            );

        const removeField: DiagramContext['removeField'] = (
            tableId,
            fieldId,
            options
        ) =>
            mutate(
                (diagram) => ({
                    ...diagram,
                    tables: diagram.tables.map((table) =>
                        table.id === tableId
                            ? removeFieldFromTable(table, fieldId)
                            : table
                    ),
                    relationships: diagram.relationships.filter(
                        (r) =>
                            !(
                                r.sourceTableId === tableId &&
                                r.sourceFieldId === fieldId
                            ) &&
                            !(
                                r.targetTableId === tableId &&
                                r.targetFieldId === fieldId
                            )
                    ),
                }),
                options
            );

        // Index operations
        const addIndex: DiagramContext['addIndex'] = (
            tableId,
            index,
            options
        ) =>
            changeTable(
                tableId,
                (table) => ({ ...table, indexes: [...table.indexes, index] }),
                options
            );

        const createIndex: DiagramContext['createIndex'] = async (tableId) => {
            const indexes = findTable(tableId)?.indexes ?? [];
            const index: DBIndex = {
                id: generateId(),
                name: uniqueName(
                    'index_',
                    indexes.length + 1,
                    indexes.map((i) => i.name)
                ),
                fieldIds: [],
                unique: false,
                createdAt: Date.now(),
            };

            await addIndex(tableId, index);

            return index;
        };

        // Check constraint operations
        const addCheckConstraint: DiagramContext['addCheckConstraint'] = (
            tableId,
            constraint,
            options
        ) =>
            changeTable(
                tableId,
                (table) => ({
                    ...table,
                    checkConstraints: [
                        ...(table.checkConstraints ?? []),
                        constraint,
                    ],
                }),
                options
            );

        const createCheckConstraint: DiagramContext['createCheckConstraint'] =
            async (tableId) => {
                const constraint: DBCheckConstraint = {
                    id: generateId(),
                    expression: '',
                    createdAt: Date.now(),
                };

                await addCheckConstraint(tableId, constraint);

                return constraint;
            };

        // Relationship operations
        const addRelationships: DiagramContext['addRelationships'] =
            add<DBRelationship>('relationships');
        const removeRelationships: DiagramContext['removeRelationships'] =
            remove('relationships');

        const createRelationship: DiagramContext['createRelationship'] =
            async ({
                sourceTableId,
                targetTableId,
                sourceFieldId,
                targetFieldId,
            }) => {
                const sourceTable = findTable(sourceTableId);
                const targetTable = findTable(targetTableId);
                const sourceField = sourceTable?.fields.find(
                    (field) => field.id === sourceFieldId
                );

                // The many side holds the foreign key, so a line drawn from
                // `orders.user_id` to `users.id` must not end up reversed.
                const isTargetKey = isKeyField(targetTable, targetFieldId);
                const isSourceMany =
                    isTargetKey && !isKeyField(sourceTable, sourceFieldId);

                // Rows that share a name and both tables are one composite
                // foreign key, so a separate relationship needs its own name.
                const baseName = `${sourceTable?.name ?? ''}_${sourceField?.name ?? ''}_fk`;
                const usedNames = committedRef.current.relationships
                    .filter(
                        (r) =>
                            r.sourceTableId === sourceTableId &&
                            r.targetTableId === targetTableId
                    )
                    .map((r) => r.name);

                const relationship: DBRelationship = {
                    id: generateId(),
                    name: usedNames.includes(baseName)
                        ? uniqueName(`${baseName}_`, 2, usedNames)
                        : baseName,
                    sourceSchema: sourceTable?.schema,
                    sourceTableId,
                    targetSchema: targetTable?.schema,
                    targetTableId,
                    sourceFieldId,
                    targetFieldId,
                    sourceCardinality: isSourceMany ? 'many' : 'one',
                    targetCardinality: isTargetKey ? 'one' : 'many',
                    createdAt: Date.now(),
                };

                await addRelationships([relationship]);

                return relationship;
            };

        // Dependency operations
        const addDependencies: DiagramContext['addDependencies'] =
            add<DBDependency>('dependencies');
        const removeDependencies: DiagramContext['removeDependencies'] =
            remove('dependencies');

        const createDependency: DiagramContext['createDependency'] = async ({
            tableId,
            dependentTableId,
        }) => {
            const dependency: DBDependency = {
                id: generateId(),
                tableId,
                dependentTableId,
                dependentSchema: findTable(dependentTableId)?.schema,
                schema: findTable(tableId)?.schema,
                createdAt: Date.now(),
            };

            await addDependencies([dependency]);

            return dependency;
        };

        // Area operations
        const addAreas: DiagramContext['addAreas'] = add<Area>('areas');
        const removeAreas: DiagramContext['removeAreas'] = remove('areas');

        const createArea: DiagramContext['createArea'] = async (attributes) => {
            const { areas } = committedRef.current;
            const area: Area = {
                id: generateId(),
                name: uniqueName(
                    'Area ',
                    areas.length + 1,
                    areas.map((a) => a.name)
                ),
                x: 0,
                y: 0,
                width: 300,
                height: 200,
                color: randomColor(),
                ...attributes,
            };

            await addAreas([area]);

            return area;
        };

        // Note operations
        const addNotes: DiagramContext['addNotes'] = add<Note>('notes');
        const removeNotes: DiagramContext['removeNotes'] = remove('notes');

        const createNote: DiagramContext['createNote'] = async (attributes) => {
            const note: Note = {
                id: generateId(),
                content: '',
                x: 0,
                y: 0,
                width: 200,
                height: 150,
                color: defaultNoteColor,
                ...attributes,
            };

            await addNotes([note]);

            return note;
        };

        // Custom type operations
        const addCustomTypes: DiagramContext['addCustomTypes'] =
            add<DBCustomType>('customTypes');
        const removeCustomTypes: DiagramContext['removeCustomTypes'] =
            remove('customTypes');

        const createCustomType: DiagramContext['createCustomType'] = async (
            attributes
        ) => {
            const { customTypes } = committedRef.current;
            const customType: DBCustomType = {
                id: generateId(),
                name: uniqueName(
                    'type_',
                    customTypes.length + 1,
                    customTypes.map((type) => type.name)
                ),
                kind: DBCustomTypeKind.enum,
                values: [],
                fields: [],
                ...attributes,
            };

            await addCustomTypes([customType]);

            return customType;
        };

        return {
            addDiagramElements: (elements, options) =>
                mutate((diagram) => addElements(diagram, elements), options),
            removeDiagramElements: (ids, options) =>
                mutate(
                    (diagram) =>
                        removeElements(diagram, {
                            tables: ids.tableIds,
                            relationships: ids.relationshipIds,
                            dependencies: ids.dependencyIds,
                            areas: ids.areaIds,
                            notes: ids.noteIds,
                        }),
                    options
                ),

            updateDiagramName: (name, options) =>
                mutate((diagram) => ({ ...diagram, name }), options),
            clearDiagramData: () =>
                mutate((diagram) => ({
                    ...diagram,
                    tables: [],
                    relationships: [],
                    dependencies: [],
                    areas: [],
                    customTypes: [],
                    notes: [],
                })),

            createTable,
            addTables,
            removeTable: (id, options) => removeTables([id], options),
            removeTables,
            updateTable: (id, attributes, options) =>
                changeTable(
                    id,
                    (table) => ({ ...table, ...attributes }),
                    options
                ),
            updateTablesState: (updateFn, options) =>
                mutate(
                    (diagram) =>
                        updateTables(diagram, updateFn, options?.forceOverride),
                    options,
                    true
                ),

            createField,
            addField,
            updateField,
            removeField,

            createIndex,
            addIndex,
            updateIndex: (tableId, indexId, index, options) =>
                changeTable(
                    tableId,
                    (table) => ({
                        ...table,
                        indexes: updateById(table.indexes, indexId, index),
                    }),
                    options
                ),
            removeIndex: (tableId, indexId, options) =>
                changeTable(
                    tableId,
                    (table) => ({
                        ...table,
                        indexes: table.indexes.filter((i) => i.id !== indexId),
                    }),
                    options
                ),

            createCheckConstraint,
            addCheckConstraint,
            updateCheckConstraint: (
                tableId,
                constraintId,
                constraint,
                options
            ) =>
                changeTable(
                    tableId,
                    (table) => ({
                        ...table,
                        checkConstraints: updateById(
                            table.checkConstraints ?? [],
                            constraintId,
                            constraint
                        ),
                    }),
                    options
                ),
            removeCheckConstraint: (tableId, constraintId, options) =>
                changeTable(
                    tableId,
                    (table) => ({
                        ...table,
                        checkConstraints: table.checkConstraints?.filter(
                            (c) => c.id !== constraintId
                        ),
                    }),
                    options
                ),

            createRelationship,
            addRelationship: (relationship, options) =>
                addRelationships([relationship], options),
            addRelationships,
            updateRelationship: (id, relationship, options) =>
                mutate(
                    (diagram) => ({
                        ...diagram,
                        relationships: updateById(
                            diagram.relationships,
                            id,
                            relationship
                        ),
                    }),
                    options
                ),
            removeRelationships,

            createDependency,
            addDependencies,
            removeDependency: (id, options) =>
                removeDependencies([id], options),
            removeDependencies,

            createArea,
            addAreas,
            updateArea: (id, area, options) =>
                mutate(
                    (diagram) => ({
                        ...diagram,
                        areas: updateById(diagram.areas, id, area),
                    }),
                    options
                ),
            removeArea: (id, options) => removeAreas([id], options),
            removeAreas,

            createNote,
            addNotes,
            updateNote: (id, note, options) =>
                mutate(
                    (diagram) => ({
                        ...diagram,
                        notes: updateById(diagram.notes, id, note),
                    }),
                    options
                ),
            removeNote: (id, options) => removeNotes([id], options),
            removeNotes,

            createCustomType,
            addCustomTypes,
            updateCustomType: (id, customType, options) =>
                mutate((current) => {
                    const diagram =
                        customType.name === undefined
                            ? current
                            : renameCustomType(current, id, customType.name);
                    return {
                        ...diagram,
                        customTypes: updateById(
                            diagram.customTypes,
                            id,
                            customType
                        ),
                    };
                }, options),
            removeCustomType: (id, options) => removeCustomTypes([id], options),
            removeCustomTypes,
        } satisfies Partial<DiagramContext>;
    }, [mutate]);

    const { tables, databaseType, customTypes } = diagram;

    const schemas = useMemo((): DBSchema[] => {
        if (!databasesWithSchemas.includes(databaseType)) {
            return [];
        }

        const defaultSchemaName = defaultSchemas[databaseType];
        const tableCounts = new Map<string, number>();
        for (const { schema } of tables) {
            if (schema) {
                tableCounts.set(schema, (tableCounts.get(schema) ?? 0) + 1);
            }
        }

        return [...tableCounts]
            .sort(([a], [b]) => {
                if (a === defaultSchemaName) return -1;
                if (b === defaultSchemaName) return 1;
                return a.localeCompare(b);
            })
            .map(([name, tableCount]) => ({
                id: schemaNameToSchemaId(name),
                name,
                tableCount,
            }));
    }, [tables, databaseType]);

    const highlightedCustomType = useMemo(
        () =>
            highlightedCustomTypeId
                ? customTypes.find(
                      (type) => type.id === highlightedCustomTypeId
                  )
                : undefined,
        [highlightedCustomTypeId, customTypes]
    );

    const value: DiagramContext = {
        ...actions,
        ...getters,
        diagramId: diagram.id,
        diagramName: diagram.name,
        databaseType,
        tables,
        relationships: diagram.relationships,
        dependencies: diagram.dependencies,
        areas: diagram.areas,
        notes: diagram.notes,
        customTypes,
        currentDiagram: committedRef.current,
        schemas,
        events,
        readonly,
        applyHistoryAction,
        updateDiagramData,
        loadDiagram,
        loadDiagramFromData,
        discardPreview,
        deleteDiagram,
        updateDiagramUpdatedAt,
        getRelationship,
        getDependency,
        getArea,
        getNote,
        getCustomType,
        highlightCustomTypeId: setHighlightedCustomTypeId,
        highlightedCustomType,
    };

    return (
        <diagramContext.Provider value={value}>
            {children}
        </diagramContext.Provider>
    );
};
