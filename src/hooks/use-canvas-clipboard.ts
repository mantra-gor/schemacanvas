import { useCallback } from 'react';
import { useReactFlow, useStore } from '@xyflow/react';
import type { Node, Edge, ReactFlowState } from '@xyflow/react';
import { useTranslation } from 'react-i18next';
import { useDiagram } from './use-diagram';
import { useCanvas } from './use-canvas';
import { toast } from '@/components/toast/use-toast';
import { generateId } from '@/lib/utils';
import type { CanvasClipboardEnvelope } from '@/pages/editor-page/canvas/clipboard/clipboard';
import {
    buildClipboardEnvelope,
    getContentBounds,
    parseClipboardEnvelope,
    preparePaste,
    serializeClipboardEnvelope,
} from '@/pages/editor-page/canvas/clipboard/clipboard';

export interface CanvasClipboardResult {
    /** True when at least one table, area or note is selected on the canvas. */
    hasSelection: boolean;
    copySelection: () => Promise<void>;
    cutSelection: () => Promise<void>;
    paste: () => Promise<void>;
    duplicateSelection: () => Promise<void>;
    deleteSelection: () => Promise<void>;
    selectAll: () => void;
    /** Pastes with the top-left corner of the content at a canvas position. */
    pasteAt: (position: { x: number; y: number }) => Promise<void>;
    /** Handlers for the document copy / cut / paste events. */
    handleCopyEvent: (event: ClipboardEvent) => void;
    handleCutEvent: (event: ClipboardEvent) => void;
    handlePasteEvent: (event: ClipboardEvent) => void;
}

const ELEMENT_NODE_TYPES = new Set(['table', 'area', 'note']);
const ELEMENT_EDGE_TYPES = new Set(['relationship-edge', 'dependency-edge']);
const PASTE_STEP = 40;

interface MemoryClipboard {
    envelope: CanvasClipboardEnvelope;
    text: string;
    /** The system clipboard could not be written: it holds older content. */
    systemWriteFailed: boolean;
}

// Shared by every component using the hook, and kept while diagrams change,
// so content can be pasted into another diagram of the same tab.
let memoryClipboard: MemoryClipboard | null = null;
const pasteCounts = new Map<string, number>();

const isSelectedElement = (node: Node) =>
    !!node.selected && !node.hidden && ELEMENT_NODE_TYPES.has(node.type ?? '');

const hasSelectionSelector = (state: ReactFlowState) =>
    state.nodes.some(isSelectedElement);

export const useCanvasClipboard = (): CanvasClipboardResult => {
    const {
        tables,
        relationships,
        dependencies,
        areas,
        notes,
        customTypes,
        databaseType,
        diagramId,
        readonly,
        addDiagramElements,
        addCustomTypes,
        removeDiagramElements,
    } = useDiagram();
    const { getNodes, getEdges, setNodes, screenToFlowPosition } =
        useReactFlow();
    const { requestSelection } = useCanvas();
    const { t } = useTranslation();
    const hasSelection = useStore(hasSelectionSelector);

    const getSelection = useCallback(() => {
        const nodes = getNodes().filter(isSelectedElement);
        const edges = getEdges().filter(
            (edge: Edge) =>
                !!edge.selected &&
                !edge.hidden &&
                ELEMENT_EDGE_TYPES.has(edge.type ?? '')
        );
        const idsOf = (type: string) =>
            nodes.filter((node) => node.type === type).map((node) => node.id);
        return {
            tableIds: idsOf('table'),
            areaIds: idsOf('area'),
            noteIds: idsOf('note'),
            relationshipIds: edges
                .filter((edge) => edge.type === 'relationship-edge')
                .map((edge) => edge.id),
            dependencyIds: edges
                .filter((edge) => edge.type === 'dependency-edge')
                .map((edge) => edge.id),
        };
    }, [getNodes, getEdges]);

    const buildEnvelope = useCallback(() => {
        const selection = getSelection();
        return buildClipboardEnvelope({
            content: {
                tables,
                relationships,
                dependencies,
                areas,
                notes,
                customTypes,
            },
            selection,
            databaseType,
            diagramId,
            copyId: generateId(),
        });
    }, [
        getSelection,
        tables,
        relationships,
        dependencies,
        areas,
        notes,
        customTypes,
        databaseType,
        diagramId,
    ]);

    /** Stores the selection in memory; returns the text for the system clipboard. */
    const storeSelection = useCallback((): string | null => {
        const envelope = buildEnvelope();
        if (!envelope) {
            return null;
        }
        const text = serializeClipboardEnvelope(envelope);
        memoryClipboard = { envelope, text, systemWriteFailed: false };
        return text;
    }, [buildEnvelope]);

    const copySelection = useCallback(async () => {
        const text = storeSelection();
        if (!text || !memoryClipboard) {
            return;
        }
        const memory = memoryClipboard;
        try {
            await navigator.clipboard.writeText(text);
        } catch {
            // Permission denied or no clipboard API: paste in this tab still
            // works from memory.
            memory.systemWriteFailed = true;
        }
    }, [storeSelection]);

    const deleteSelection = useCallback(async () => {
        if (readonly) {
            return;
        }
        const selection = getSelection();
        if (
            selection.tableIds.length +
                selection.areaIds.length +
                selection.noteIds.length +
                selection.relationshipIds.length +
                selection.dependencyIds.length ===
            0
        ) {
            return;
        }
        await removeDiagramElements(selection, { updateHistory: true });
    }, [readonly, getSelection, removeDiagramElements]);

    const insert = useCallback(
        async (
            envelope: CanvasClipboardEnvelope,
            placement:
                | { kind: 'offset'; steps: number }
                | { kind: 'at'; position: { x: number; y: number } }
        ) => {
            if (readonly) {
                return;
            }

            const bounds = getContentBounds(envelope);
            if (!bounds) {
                return;
            }

            let offset: { x: number; y: number };
            if (placement.kind === 'at') {
                offset = {
                    x: placement.position.x - bounds.x,
                    y: placement.position.y - bounds.y,
                };
            } else {
                const step = PASTE_STEP * placement.steps;
                offset = { x: step, y: step };

                // Content that would land outside the view is centered in it.
                const canvas = document.getElementById('canvas');
                const rect = canvas?.getBoundingClientRect();
                if (rect && rect.width > 0) {
                    const topLeft = screenToFlowPosition({
                        x: rect.left,
                        y: rect.top,
                    });
                    const bottomRight = screenToFlowPosition({
                        x: rect.right,
                        y: rect.bottom,
                    });
                    const left = bounds.x + offset.x;
                    const top = bounds.y + offset.y;
                    const isVisible =
                        left < bottomRight.x &&
                        left + bounds.width > topLeft.x &&
                        top < bottomRight.y &&
                        top + bounds.height > topLeft.y;
                    if (!isVisible) {
                        offset = {
                            x:
                                (topLeft.x + bottomRight.x) / 2 -
                                bounds.width / 2 -
                                bounds.x +
                                step,
                            y:
                                (topLeft.y + bottomRight.y) / 2 -
                                bounds.height / 2 -
                                bounds.y +
                                step,
                        };
                    }
                }
            }

            const prepared = preparePaste({
                envelope,
                target: {
                    databaseType,
                    tables,
                    relationships,
                    areas,
                    notes,
                    customTypes,
                },
                offset: {
                    x: Math.round(offset.x),
                    y: Math.round(offset.y),
                },
                generateId,
            });

            requestSelection(prepared.nodeIds);
            // Both start in the same synchronous task: one undo step.
            const additions = [
                prepared.customTypes.length > 0
                    ? addCustomTypes(prepared.customTypes)
                    : Promise.resolve(),
                addDiagramElements({
                    tables: prepared.tables,
                    relationships: prepared.relationships,
                    dependencies: prepared.dependencies,
                    areas: prepared.areas,
                    notes: prepared.notes,
                }),
            ];
            await Promise.all(additions);

            if (prepared.typeConversions.length > 0) {
                toast({
                    title: t('canvas.paste_types_converted', {
                        count: prepared.typeConversions.length,
                    }),
                    description:
                        prepared.typeConversions.slice(0, 8).join(', ') +
                        (prepared.typeConversions.length > 8 ? ', …' : ''),
                });
            }
        },
        [
            readonly,
            screenToFlowPosition,
            databaseType,
            tables,
            relationships,
            areas,
            notes,
            customTypes,
            requestSelection,
            addCustomTypes,
            addDiagramElements,
            t,
        ]
    );

    const pasteEnvelope = useCallback(
        (
            envelope: CanvasClipboardEnvelope,
            position?: { x: number; y: number }
        ) => {
            if (position) {
                return insert(envelope, { kind: 'at', position });
            }
            const key = `${envelope.copyId}:${diagramId}`;
            const sameDiagram = envelope.diagramId === diagramId;
            const steps = pasteCounts.get(key) ?? (sameDiagram ? 1 : 0);
            pasteCounts.set(key, steps + 1);
            return insert(envelope, { kind: 'offset', steps });
        },
        [insert, diagramId]
    );

    /**
     * The content to paste for a system clipboard text (null: it could not
     * be read). Our own memory is used when the system clipboard is not
     * available or was never written.
     */
    const resolvePasteContent = (
        text: string | null
    ): CanvasClipboardEnvelope | null => {
        if (text !== null && memoryClipboard && text === memoryClipboard.text) {
            return memoryClipboard.envelope;
        }
        const parsed = parseClipboardEnvelope(text);
        if (parsed) {
            return parsed;
        }
        if (
            memoryClipboard &&
            (text === null || !text || memoryClipboard.systemWriteFailed)
        ) {
            return memoryClipboard.envelope;
        }
        return null;
    };

    const readSystemClipboard = async (): Promise<string | null> => {
        try {
            return await navigator.clipboard.readText();
        } catch {
            return null;
        }
    };

    const pasteFromSystem = useCallback(
        async (position?: { x: number; y: number }) => {
            if (readonly) {
                return;
            }
            const envelope = resolvePasteContent(await readSystemClipboard());
            if (!envelope) {
                toast({ title: t('canvas.nothing_to_paste') });
                return;
            }
            await pasteEnvelope(envelope, position);
        },

        [readonly, pasteEnvelope, t]
    );

    const paste = useCallback(() => pasteFromSystem(), [pasteFromSystem]);
    const pasteAt = useCallback(
        (position: { x: number; y: number }) => pasteFromSystem(position),
        [pasteFromSystem]
    );

    const cutSelection = useCallback(async () => {
        if (readonly) {
            return;
        }
        const copied = copySelection();
        // Removed in the same task as the copy, before awaiting the clipboard.
        await Promise.all([copied, deleteSelection()]);
    }, [readonly, copySelection, deleteSelection]);

    const duplicateSelection = useCallback(async () => {
        const envelope = buildEnvelope();
        if (envelope) {
            await insert(envelope, { kind: 'offset', steps: 1 });
        }
    }, [buildEnvelope, insert]);

    const selectAll = useCallback(() => {
        setNodes((nodes) =>
            nodes.map((node) => {
                const selected =
                    !node.hidden && ELEMENT_NODE_TYPES.has(node.type ?? '');
                return node.selected === selected
                    ? node
                    : { ...node, selected };
            })
        );
    }, [setNodes]);

    const handleCopyEvent = useCallback(
        (event: ClipboardEvent) => {
            const text = storeSelection();
            if (!text || !event.clipboardData) {
                return;
            }
            event.clipboardData.setData('text/plain', text);
            event.preventDefault();
        },
        [storeSelection]
    );

    const handleCutEvent = useCallback(
        (event: ClipboardEvent) => {
            if (readonly) {
                return;
            }
            handleCopyEvent(event);
            if (event.defaultPrevented) {
                void deleteSelection();
            }
        },
        [readonly, handleCopyEvent, deleteSelection]
    );

    const handlePasteEvent = useCallback(
        (event: ClipboardEvent) => {
            if (readonly) {
                return;
            }
            const text = event.clipboardData?.getData('text/plain') ?? null;
            const envelope = resolvePasteContent(text);
            if (!envelope) {
                return;
            }
            event.preventDefault();
            void pasteEnvelope(envelope);
        },

        [readonly, pasteEnvelope]
    );

    return {
        hasSelection,
        copySelection,
        cutSelection,
        paste,
        pasteAt,
        duplicateSelection,
        deleteSelection,
        selectAll,
        handleCopyEvent,
        handleCutEvent,
        handlePasteEvent,
    };
};
