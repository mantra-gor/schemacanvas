import { useMemo } from 'react';
import { useDiagramFilter } from '@/context/diagram-filter-context/use-diagram-filter';
import { useDiagram } from '@/hooks/use-diagram';
import { useDialog } from '@/hooks/use-dialog';
import { useFocusOn } from '@/hooks/use-focus-on';
import { useLayout } from '@/hooks/use-layout';
import { useLocalConfig } from '@/hooks/use-local-config';
import { defaultSchemas } from '@/lib/data/default-schemas';
import { compareTables } from '@/lib/domain/db-table';
import { generateId } from '@/lib/utils';
import { getOrderAfterMove } from '@/lib/utils/ordering';
import { preparePaste } from '@/pages/editor-page/canvas/clipboard/clipboard';
import { sortObjects, toInspectedObject, type ObjectRow } from './object-tree';

/** Everything that can be done with the objects of the list. */
export const useObjectActions = () => {
    const {
        tables,
        areas,
        notes,
        customTypes,
        currentDiagram,
        schemas,
        databaseType,
        readonly,
        highlightCustomTypeId,
        addTables,
        removeTable,
        updateTable,
        updateTablesState,
        createField,
        createIndex,
        removeRelationships,
        updateRelationship,
        removeDependency,
        removeArea,
        updateArea,
        removeNote,
        updateNote,
        removeCustomType,
        updateCustomType,
    } = useDiagram();
    const { addTablesToFilter, removeTablesFromFilter } = useDiagramFilter();
    const { openTableSchemaDialog } = useDialog();
    const { setShowDBViews } = useLocalConfig();
    const { inspect } = useLayout();
    const focus = useFocusOn();

    return useMemo(() => {
        const findTable = (id: string) => tables.find((t) => t.id === id);

        const showTables = (tableIds: string[]) => {
            addTablesToFilter({ tableIds });
            if (tableIds.some((id) => findTable(id)?.isView)) {
                setShowDBViews(true);
            }
        };

        const selectOnCanvas = ({ kind, id, isHidden }: ObjectRow) => {
            if (isHidden || kind === 'customType') {
                focus.clearSelection();
            } else if (kind === 'relationship' || kind === 'dependency') {
                focus.selectEdge(id);
            } else {
                focus.selectNode(id);
            }
        };

        return {
            isReadonly: !!readonly,

            /** Shows an object in the inspector, and selects it. */
            open: (row: ObjectRow) => {
                inspect(toInspectedObject(row));
                selectOnCanvas(row);
            },

            /** Moves the canvas to an object. */
            showOnCanvas: ({ kind, id, isHidden, tableIds }: ObjectRow) => {
                if (isHidden) showTables(tableIds);
                switch (kind) {
                    case 'table':
                    case 'view':
                        return focus.focusOnTable(id);
                    case 'area':
                        return focus.focusOnArea(id);
                    case 'note':
                        return focus.focusOnNote(id);
                    case 'relationship':
                        return focus.focusOnRelationship(
                            id,
                            tableIds[0],
                            tableIds[1]
                        );
                    case 'dependency':
                        return focus.focusOnDependency(
                            id,
                            tableIds[0],
                            tableIds[1]
                        );
                    case 'customType':
                        return;
                }
            },

            setTablesVisible: (tableIds: string[], isVisible: boolean) =>
                isVisible
                    ? showTables(tableIds)
                    : removeTablesFromFilter({ tableIds }),

            rename: ({ kind, id, memberIds }: ObjectRow, name: string) => {
                switch (kind) {
                    case 'table':
                    case 'view':
                        return updateTable(id, { name });
                    case 'area':
                        return updateArea(id, { name });
                    case 'customType':
                        return updateCustomType(id, { name });
                    case 'relationship':
                        return memberIds?.forEach((memberId) =>
                            updateRelationship(memberId, { name })
                        );
                }
            },

            setColor: ({ kind, id }: ObjectRow, color: string) => {
                switch (kind) {
                    case 'table':
                    case 'view':
                        return updateTable(id, { color });
                    case 'area':
                        return updateArea(id, { color });
                    case 'note':
                        return updateNote(id, { color });
                }
            },

            remove: ({ kind, id, memberIds = [id] }: ObjectRow) => {
                switch (kind) {
                    case 'table':
                    case 'view':
                        return removeTable(id);
                    case 'relationship':
                        return removeRelationships(memberIds);
                    case 'dependency':
                        return removeDependency(id);
                    case 'area':
                        return removeArea(id);
                    case 'note':
                        return removeNote(id);
                    case 'customType':
                        return removeCustomType(id);
                }
            },

            /** Moves an object to the place of another one of its kind. */
            move: ({ kind, id: fromId }: ObjectRow, toId: string) => {
                switch (kind) {
                    case 'table':
                    case 'view': {
                        const order = getOrderAfterMove(
                            [...tables].sort(compareTables),
                            fromId,
                            toId
                        );
                        return updateTablesState((current) =>
                            current.map(({ id }) => ({
                                id,
                                order: order.get(id),
                            }))
                        );
                    }
                    case 'area':
                        return getOrderAfterMove(
                            sortObjects(areas, 'custom', ({ name }) => name),
                            fromId,
                            toId
                        ).forEach((order, id) => updateArea(id, { order }));
                    case 'note':
                        return getOrderAfterMove(
                            sortObjects(
                                notes,
                                'custom',
                                ({ content }) => content
                            ),
                            fromId,
                            toId
                        ).forEach((order, id) => updateNote(id, { order }));
                    case 'customType':
                        return getOrderAfterMove(
                            sortObjects(
                                customTypes,
                                'custom',
                                ({ name }) => name
                            ),
                            fromId,
                            toId
                        ).forEach((order, id) =>
                            updateCustomType(id, { order })
                        );
                }
            },

            hasSchemas: schemas.length > 0 || !!defaultSchemas[databaseType],

            changeSchema: (tableId: string) =>
                openTableSchemaDialog({
                    table: findTable(tableId),
                    schemas,
                    allowSchemaCreation: true,
                    onConfirm: ({ schema }) =>
                        // The others are in the default schema until they
                        // name one
                        updateTablesState((current) =>
                            current.map((table) => ({
                                ...table,
                                schema:
                                    table.id === tableId
                                        ? schema.name
                                        : table.schema ||
                                          defaultSchemas[databaseType],
                            }))
                        ),
                }),

            addField: (tableId: string) => {
                void createField(tableId);
                inspect({ kind: 'table', id: tableId });
            },

            addIndex: (tableId: string) => {
                void createIndex(tableId);
                inspect({ kind: 'table', id: tableId });
            },

            duplicateTable: (tableId: string) => {
                const table = findTable(tableId);
                if (!table) return;
                const nothing = {
                    relationships: [],
                    dependencies: [],
                    areas: [],
                    notes: [],
                    customTypes: [],
                };
                const copy = preparePaste({
                    envelope: { databaseType, tables: [table], ...nothing },
                    target: {
                        databaseType,
                        tables: currentDiagram.tables ?? [],
                        relationships: currentDiagram.relationships ?? [],
                        areas: currentDiagram.areas ?? [],
                        notes: currentDiagram.notes ?? [],
                        customTypes: currentDiagram.customTypes ?? [],
                    },
                    offset: { x: 30, y: 50 },
                    generateId,
                });
                void addTables(copy.tables);
                inspect({ kind: 'table', id: copy.tables[0].id });
            },

            setNoteContent: (id: string, content: string) =>
                updateNote(id, { content }),

            highlightCustomType: highlightCustomTypeId,
        };
    }, [
        tables,
        areas,
        notes,
        customTypes,
        currentDiagram,
        schemas,
        databaseType,
        readonly,
        highlightCustomTypeId,
        addTables,
        removeTable,
        updateTable,
        updateTablesState,
        createField,
        createIndex,
        removeRelationships,
        updateRelationship,
        removeDependency,
        removeArea,
        updateArea,
        removeNote,
        updateNote,
        removeCustomType,
        updateCustomType,
        addTablesToFilter,
        removeTablesFromFilter,
        openTableSchemaDialog,
        setShowDBViews,
        inspect,
        focus,
    ]);
};

export type ObjectActions = ReturnType<typeof useObjectActions>;
