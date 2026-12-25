import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createSampleDiagram } from '@/context/diagram-context/__tests__/sample-diagram';
import { DiagramProvider } from '@/context/diagram-context/diagram-provider';
import { DiffProvider } from '@/context/diff-context/diff-provider';
import { HistoryProvider } from '@/context/history-context/history-provider';
import { RedoUndoStackProvider } from '@/context/history-context/redo-undo-stack-provider';
import { createMemoryStorage } from '@/context/storage-context/__tests__/memory-storage';
import { storageContext } from '@/context/storage-context/storage-context';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import { useDiagram } from '../use-diagram';
import { useForeignKeyEditor } from '../use-foreign-key-editor';
import { useHistory } from '../use-history';

const [first] = createSampleDiagram().relationships!;
const second: DBRelationship = { ...first, id: 'second_column' };
const other: DBRelationship = { ...first, id: 'other', name: 'other_fk' };

const setup = async () => {
    const { storage } = createMemoryStorage([
        createSampleDiagram({ relationships: [first, second, other] }),
    ]);
    const wrapper: React.FC<React.PropsWithChildren> = ({ children }) => (
        <storageContext.Provider value={storage}>
            <RedoUndoStackProvider>
                <DiffProvider>
                    <DiagramProvider>
                        <HistoryProvider>{children}</HistoryProvider>
                    </DiagramProvider>
                </DiffProvider>
            </RedoUndoStackProvider>
        </storageContext.Provider>
    );
    const { result } = renderHook(
        () => {
            const db = useDiagram();
            return {
                db,
                history: useHistory(),
                editor: useForeignKeyEditor(
                    db.relationships.find(({ id }) => id === first.id) ?? first
                ),
            };
        },
        { wrapper }
    );
    await act(async () => {
        await result.current.db.loadDiagram('diagram');
    });
    return result;
};

describe('useForeignKeyEditor', () => {
    it('updates every column of a composite key as one undo step', async () => {
        const result = await setup();
        const onDelete = () =>
            Object.fromEntries(
                result.current.db.relationships.map(({ id, onDelete }) => [
                    id,
                    onDelete ?? null,
                ])
            );
        const before = onDelete();

        await act(async () =>
            result.current.editor.setReferentialAction('onDelete', 'set null')
        );
        expect(onDelete()).toEqual({
            [first.id]: 'set null',
            [second.id]: 'set null',
            [other.id]: before[other.id],
        });

        await act(async () => result.current.history.undo());
        expect(onDelete()).toEqual(before);
        expect(result.current.history.hasUndo).toBe(false);
    });
});
