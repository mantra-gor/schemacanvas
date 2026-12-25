import type { DiagramChanges } from './diagram-changes';
import { mergeDiagramChanges } from './diagram-changes';

export interface DiagramSaverOptions {
    write: (diagramId: string, changes: DiagramChanges) => Promise<void>;
    onSaved: (diagramId: string) => void;
    onFailed: (diagramId: string, error: unknown) => void;
    retryDelayMs?: number;
}

/**
 * Autosave queue. Writes run one at a time and in order; edits made while one
 * is running are merged into the next. Changes that could not be written are
 * kept and written together with the next edit, retry or manual save.
 */
export class DiagramSaver {
    private pending = new Map<string, DiagramChanges>();
    private writing = new Map<string, DiagramChanges>();
    private failed = new Set<string>();
    private running: Promise<void> | null = null;
    private retryTimer: ReturnType<typeof setTimeout> | undefined;

    constructor(private readonly options: DiagramSaverOptions) {}

    /** Resolves once a write was attempted; failures go to `onFailed`. */
    save(diagramId: string, changes: DiagramChanges): Promise<void> {
        this.pending.set(
            diagramId,
            mergeDiagramChanges(this.pending.get(diagramId), changes)
        );
        this.failed.delete(diagramId);
        return this.start();
    }

    /** Writes everything still waiting, including changes that failed before. */
    flush(): Promise<void> {
        this.failed.clear();
        return this.start();
    }

    /** Everything a read of the diagram may not contain yet */
    getPending(diagramId: string): DiagramChanges | undefined {
        const pending = this.pending.get(diagramId);
        const writing = this.writing.get(diagramId);
        return pending && writing
            ? mergeDiagramChanges(writing, pending)
            : (pending ?? writing);
    }

    discard(diagramId: string): void {
        this.pending.delete(diagramId);
        this.failed.delete(diagramId);
    }

    private start(): Promise<void> {
        clearTimeout(this.retryTimer);
        this.running ??= this.drain().finally(() => {
            this.running = null;
            if (this.pending.size > 0) {
                this.retryTimer = setTimeout(
                    () => void this.flush(),
                    this.options.retryDelayMs ?? 10_000
                );
            }
        });
        return this.running;
    }

    private async drain(): Promise<void> {
        for (;;) {
            const next = [...this.pending].find(([id]) => !this.failed.has(id));
            if (!next) {
                return;
            }

            const [diagramId, changes] = next;
            this.pending.delete(diagramId);
            this.writing.set(diagramId, changes);

            try {
                await this.options.write(diagramId, changes);
                this.writing.delete(diagramId);
                if (!this.pending.has(diagramId)) {
                    this.options.onSaved(diagramId);
                }
            } catch (error) {
                this.writing.delete(diagramId);
                const newer = this.pending.get(diagramId);
                this.pending.set(
                    diagramId,
                    newer ? mergeDiagramChanges(changes, newer) : changes
                );
                if (!newer) {
                    this.failed.add(diagramId);
                }
                this.options.onFailed(diagramId, error);
            }
        }
    }
}
