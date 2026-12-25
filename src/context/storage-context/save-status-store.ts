import type { StorageErrorCode } from './storage-errors';

export interface SaveStatusSnapshot {
    status: 'saved' | 'saving' | 'error';
    lastSavedAt: Date | null;
    errorCode: StorageErrorCode | null;
}

const initialSnapshot: SaveStatusSnapshot = {
    status: 'saved',
    lastSavedAt: null,
    errorCode: null,
};

/** Tracks whether what the user sees is also what is stored. */
export class SaveStatusStore {
    private activeWrites = 0;
    private unsaved = new Map<string, StorageErrorCode>();
    private snapshot: SaveStatusSnapshot = initialSnapshot;
    private listeners = new Set<() => void>();

    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    };

    getSnapshot = (): SaveStatusSnapshot => this.snapshot;

    /** Reports 'saving' until the returned promise settles. */
    track = async <T>(write: () => Promise<T>): Promise<T> => {
        this.activeWrites++;
        this.update();
        try {
            return await write();
        } finally {
            this.activeWrites--;
            this.update();
        }
    };

    markSaved = (diagramId: string, savedAt: Date = new Date()): void => {
        this.unsaved.delete(diagramId);
        this.update(savedAt);
    };

    /** Call when opening a diagram that was saved earlier. */
    setLastSavedAt = (savedAt: Date): void => this.update(savedAt);

    /** The edits of this diagram exist in memory only. */
    markUnsaved = (diagramId: string, errorCode: StorageErrorCode): void => {
        this.unsaved.set(diagramId, errorCode);
        this.update();
    };

    /** The diagram no longer exists, so nothing is left to save for it. */
    forget = (diagramId: string): void => {
        this.unsaved.delete(diagramId);
        this.update();
    };

    private update(lastSavedAt: Date | null = this.snapshot.lastSavedAt) {
        const errorCode = [...this.unsaved.values()][0] ?? null;
        const status = errorCode
            ? 'error'
            : this.activeWrites > 0
              ? 'saving'
              : 'saved';

        if (
            status === this.snapshot.status &&
            errorCode === this.snapshot.errorCode &&
            lastSavedAt === this.snapshot.lastSavedAt
        ) {
            return;
        }

        this.snapshot = { status, errorCode, lastSavedAt };
        this.listeners.forEach((listener) => listener());
    }
}

export const saveStatusStore = new SaveStatusStore();
