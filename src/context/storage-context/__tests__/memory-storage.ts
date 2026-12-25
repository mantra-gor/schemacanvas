import type { Diagram } from '@/lib/domain/diagram';
import { applyDiagramChanges } from '../diagram-changes';
import { DiagramSaver } from '../diagram-saver';
import { saveStatusStore } from '../save-status-store';
import type { StorageContext } from '../storage-context';
import { storageInitialValue } from '../storage-context';
import { getStorageErrorCode } from '../storage-errors';

/** Storage that keeps diagrams in a map and can be told to fail. */
export const createMemoryStorage = (initial: Diagram[] = []) => {
    const diagrams = new Map(
        initial.map((diagram) => [diagram.id, structuredClone(diagram)])
    );
    const control: { failure: Error | null; writes: number } = {
        failure: null,
        writes: 0,
    };

    const saver = new DiagramSaver({
        write: async (id, changes) => {
            await Promise.resolve();
            if (control.failure) {
                throw control.failure;
            }
            control.writes++;
            diagrams.set(
                id,
                structuredClone(applyDiagramChanges(diagrams.get(id)!, changes))
            );
        },
        onSaved: (id) => saveStatusStore.markSaved(id),
        onFailed: (id, error) =>
            saveStatusStore.markUnsaved(id, getStorageErrorCode(error)),
    });

    const storage: StorageContext = {
        ...storageInitialValue,
        getDiagram: async (id) => structuredClone(diagrams.get(id)),
        listDiagramSummaries: async () =>
            [...diagrams.values()].map((diagram) => ({
                ...diagram,
                tableCount: diagram.tables?.length ?? 0,
            })),
        updateDiagram: async ({ id, attributes }) => {
            diagrams.set(id, { ...diagrams.get(id)!, ...attributes });
        },
        deleteDiagram: async (id) => {
            saver.discard(id);
            diagrams.delete(id);
        },
        saveDiagramChanges: (id, changes) =>
            saveStatusStore.track(() => saver.save(id, changes)),
        flushDiagramChanges: () => saveStatusStore.track(() => saver.flush()),
    };

    return { storage, diagrams, control };
};
