import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DiagramChanges } from '../diagram-changes';
import { DiagramSaver } from '../diagram-saver';
import { SaveStatusStore } from '../save-status-store';
import {
    DiagramMissingError,
    getStorageErrorCode,
    StorageError,
} from '../storage-errors';

const rename = (name: string): DiagramChanges => ({
    attributes: { name },
    put: {},
    remove: {},
});

const putNote = (id: string): DiagramChanges => ({
    attributes: {},
    put: { notes: [{ id }] },
    remove: {},
});

const setup = () => {
    const written: DiagramChanges[] = [];
    const writes: { resolve: () => void; reject: (e: Error) => void }[] = [];
    const onSaved = vi.fn();
    const onFailed = vi.fn();
    const saver = new DiagramSaver({
        write: (_id, changes) => {
            written.push(changes);
            return new Promise((resolve, reject) =>
                writes.push({ resolve, reject })
            );
        },
        onSaved,
        onFailed,
        retryDelayMs: 1000,
    });
    return { saver, written, writes, onSaved, onFailed };
};

const settled = () => vi.advanceTimersByTimeAsync(0);

describe('DiagramSaver', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it('writes one at a time and merges edits made meanwhile', async () => {
        const { saver, written, writes, onSaved } = setup();

        saver.save('d', rename('1'));
        saver.save('d', rename('2'));
        saver.save('d', rename('3'));
        expect(written).toHaveLength(1);

        writes[0].resolve();
        await settled();
        expect(written.map((c) => c.attributes.name)).toEqual(['1', '3']);
        expect(onSaved).not.toHaveBeenCalled();

        writes[1].resolve();
        await settled();
        expect(onSaved).toHaveBeenCalledOnce();
    });

    it('keeps failed changes and writes them with the next edit', async () => {
        const { saver, written, writes, onFailed, onSaved } = setup();

        saver.save('d', putNote('a'));
        writes[0].reject(new Error('full'));
        await settled();
        expect(onFailed).toHaveBeenCalledOnce();
        expect(saver.getPending('d')?.put.notes).toEqual([{ id: 'a' }]);

        saver.save('d', putNote('b'));
        expect(written[1].put.notes).toEqual([{ id: 'a' }, { id: 'b' }]);
        writes[1].resolve();
        await settled();
        expect(onSaved).toHaveBeenCalledOnce();
        expect(saver.getPending('d')).toBeUndefined();
    });

    it('retries by itself and stops once everything is written', async () => {
        const { saver, written, writes, onSaved } = setup();

        saver.save('d', rename('x'));
        writes[0].reject(new Error('busy'));
        await vi.advanceTimersByTimeAsync(1000);
        expect(written).toHaveLength(2);

        writes[1].resolve();
        await vi.advanceTimersByTimeAsync(10_000);
        expect(onSaved).toHaveBeenCalledOnce();
        expect(written).toHaveLength(2);
    });

    it('counts changes that are being written as pending', async () => {
        const { saver, writes } = setup();
        saver.save('d', putNote('a'));
        expect(saver.getPending('d')?.put.notes).toEqual([{ id: 'a' }]);
        saver.save('d', putNote('b'));
        expect(saver.getPending('d')?.put.notes).toEqual([
            { id: 'a' },
            { id: 'b' },
        ]);

        writes[0].resolve();
        await settled();
        expect(saver.getPending('d')?.put.notes).toEqual([{ id: 'b' }]);
        writes[1].resolve();
        await settled();
        expect(saver.getPending('d')).toBeUndefined();
    });

    it('drops the changes of a deleted diagram', async () => {
        const { saver, written, writes } = setup();
        saver.save('d', rename('1'));
        saver.save('d', rename('2'));
        saver.discard('d');
        writes[0].resolve();
        await settled();
        expect(written).toHaveLength(1);
    });
});

describe('SaveStatusStore', () => {
    it('goes from saving to saved', async () => {
        const store = new SaveStatusStore();
        const seen: string[] = [];
        store.subscribe(() => seen.push(store.getSnapshot().status));

        await store.track(async () => store.markSaved('d', new Date(5)));

        expect(seen[0]).toBe('saving');
        expect(store.getSnapshot()).toEqual({
            status: 'saved',
            lastSavedAt: new Date(5),
            errorCode: null,
        });
    });

    it('stays in error until the same diagram is saved', async () => {
        const store = new SaveStatusStore();
        store.markUnsaved('d', 'file_error');

        await store.track(async () => undefined);
        store.markSaved('other');
        expect(store.getSnapshot()).toMatchObject({
            status: 'error',
            errorCode: 'file_error',
        });

        store.markSaved('d');
        expect(store.getSnapshot().status).toBe('saved');
    });
});

describe('getStorageErrorCode', () => {
    it.each([
        [new StorageError('unreachable', 'x'), 'unreachable'],
        [new DiagramMissingError('d'), 'diagram_missing'],
        [new Error('x'), 'unknown'],
        [undefined, 'unknown'],
    ])('maps %o to %s', (error, code) => {
        expect(getStorageErrorCode(error)).toBe(code);
    });
});
