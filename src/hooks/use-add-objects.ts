import { useMemo } from 'react';
import { useReactFlow, useStoreApi } from '@xyflow/react';
import { useDiagramFilter } from '@/context/diagram-filter-context/use-diagram-filter';
import { useDiagram } from '@/hooks/use-diagram';
import { useDialog } from '@/hooks/use-dialog';
import { useLayout } from '@/hooks/use-layout';
import { useLocalConfig } from '@/hooks/use-local-config';
import type { DBSchema } from '@/lib/domain';

const NEW_OBJECT_SIZE = { width: 260, height: 160 };
const MARGIN = 40;

/**
 * Adds things to the diagram, in a free place that the canvas shows, and opens
 * their properties. What needs more input than that opens its dialog.
 */
export const useAddObjects = () => {
    const { createTable, createArea, createNote, createCustomType } =
        useDiagram();
    const { schemasDisplayed } = useDiagramFilter();
    const {
        openTableSchemaDialog,
        openCreateRelationshipDialog,
        openCreateDependencyDialog,
    } = useDialog();
    const { inspect } = useLayout();
    const { setShowDBViews } = useLocalConfig();
    const { screenToFlowPosition, getNodes, getNodesBounds } = useReactFlow();
    const store = useStoreApi();

    return useMemo(() => {
        const findFreePlace = (): { x: number; y: number } => {
            const canvas = store.getState().domNode?.getBoundingClientRect();
            if (!canvas) return { x: 0, y: 0 };

            const start = screenToFlowPosition({
                x: canvas.left,
                y: canvas.top,
            });
            const end = screenToFlowPosition({
                x: canvas.right,
                y: canvas.bottom,
            });
            const occupied = getNodes()
                .filter((node) => !node.hidden && node.type !== 'area')
                .map((node) => getNodesBounds([node]));
            const { width, height } = NEW_OBJECT_SIZE;
            const isFree = (x: number, y: number) =>
                occupied.every(
                    (node) =>
                        x + width + MARGIN <= node.x ||
                        node.x + node.width + MARGIN <= x ||
                        y + height + MARGIN <= node.y ||
                        node.y + node.height + MARGIN <= y
                );

            // From the middle outwards would jump around: go line by line.
            const first = {
                x: start.x + 2 * MARGIN,
                y: start.y + MARGIN,
            };
            for (let y = first.y; y + height <= end.y; y += MARGIN) {
                for (let x = first.x; x + width <= end.x; x += MARGIN) {
                    if (isFree(x, y)) {
                        return { x: Math.round(x), y: Math.round(y) };
                    }
                }
            }
            return { x: Math.round(first.x), y: Math.round(first.y) };
        };

        const addTableTo = async (
            schema: DBSchema | undefined,
            isView: boolean
        ) => {
            const table = await createTable({
                ...findFreePlace(),
                schema: schema?.name,
                ...(isView ? { isView } : {}),
            });
            inspect({ kind: 'table', id: table.id });
        };

        const addTableOrView = (isView: boolean) => {
            if (isView) setShowDBViews(true);
            if (schemasDisplayed.length > 1) {
                openTableSchemaDialog({
                    onConfirm: ({ schema }) => addTableTo(schema, isView),
                    schemas: schemasDisplayed,
                });
            } else {
                void addTableTo(schemasDisplayed[0], isView);
            }
        };

        return {
            addTable: () => addTableOrView(false),
            addView: () => addTableOrView(true),
            addRelationship: () => openCreateRelationshipDialog(),
            addDependency: () => openCreateDependencyDialog(),
            addArea: async () => {
                const area = await createArea(findFreePlace());
                inspect({ kind: 'area', id: area.id });
            },
            addNote: async () => {
                const note = await createNote(findFreePlace());
                inspect({ kind: 'note', id: note.id });
            },
            addCustomType: async () => {
                const type = await createCustomType();
                inspect({ kind: 'customType', id: type.id });
            },
        };
    }, [
        createTable,
        createArea,
        createNote,
        createCustomType,
        schemasDisplayed,
        openTableSchemaDialog,
        openCreateRelationshipDialog,
        openCreateDependencyDialog,
        inspect,
        setShowDBViews,
        screenToFlowPosition,
        getNodes,
        getNodesBounds,
        store,
    ]);
};
