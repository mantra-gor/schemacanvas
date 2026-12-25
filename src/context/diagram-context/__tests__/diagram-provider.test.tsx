import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DiffProvider } from '@/context/diff-context/diff-provider';
import { HistoryProvider } from '@/context/history-context/history-provider';
import {
    MAX_UNDO_STEPS,
    RedoUndoStackProvider,
} from '@/context/history-context/redo-undo-stack-provider';
import { createMemoryStorage } from '@/context/storage-context/__tests__/memory-storage';
import { diagramCollectionNames } from '@/context/storage-context/diagram-changes';
import { storageContext } from '@/context/storage-context/storage-context';
import { useDiagram } from '@/hooks/use-diagram';
import { useHistory } from '@/hooks/use-history';
import { useSaveStatus } from '@/hooks/use-save-status';
import type { Diagram } from '@/lib/domain/diagram';
import type { DiagramContext } from '../diagram-context';
import { DiagramProvider } from '../diagram-provider';
import { createSampleDiagram, sampleTable } from './sample-diagram';

const contentOf = (diagram: Diagram) => ({ ...diagram, updatedAt: undefined });

// Storage reads elements by id, so their order is not part of what is saved.
const inIdOrder = (diagram: ReturnType<typeof contentOf>) => ({
    ...diagram,
    ...Object.fromEntries(
        diagramCollectionNames.map((name) => [
            name,
            [...diagram[name]!].sort((a, b) => a.id.localeCompare(b.id)),
        ])
    ),
});

const setup = async (...extraDiagrams: Diagram[]) => {
    const memory = createMemoryStorage([
        createSampleDiagram(),
        ...extraDiagrams,
    ]);
    const wrapper: React.FC<React.PropsWithChildren> = ({ children }) => (
        <storageContext.Provider value={memory.storage}>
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
        () => ({
            db: useDiagram(),
            history: useHistory(),
            status: useSaveStatus(),
        }),
        { wrapper }
    );
    const run = (action: (db: DiagramContext) => unknown) =>
        act(async () => {
            await action(result.current.db);
        });
    const undo = () => act(async () => result.current.history.undo());
    const redo = () => act(async () => result.current.history.redo());

    await run((db) => db.loadDiagram('diagram'));

    return {
        ...memory,
        result,
        run,
        undo,
        redo,
        shown: () => contentOf(result.current.db.currentDiagram),
        stored: (id = 'diagram') => contentOf(memory.diagrams.get(id)!),
        undoAll: async () => {
            let steps = 0;
            while (result.current.history.hasUndo) {
                await undo();
                steps++;
            }
            return steps;
        },
    };
};

const {
    areas: [area],
    notes: [note],
    relationships: [relationship],
} = createSampleDiagram() as Required<Diagram>;

const actions: Record<string, (db: DiagramContext) => unknown> = {
    updateDiagramName: (db) => db.updateDiagramName('Renamed'),
    clearDiagramData: (db) => db.clearDiagramData(),
    updateDiagramData: (db) =>
        db.updateDiagramData(
            createSampleDiagram({ tables: [sampleTable('users')] })
        ),
    createTable: (db) => db.createTable(),
    addTables: (db) => db.addTables([sampleTable('a'), sampleTable('b')]),
    removeTables: (db) => db.removeTables(['users', 'logs']),
    updateTable: (db) =>
        db.updateTable('users', { name: 'people', color: '#123456' }),
    'updateTablesState (move)': (db) =>
        db.updateTablesState((tables) =>
            tables.map(({ id, x }) => ({ id, x: x + 5 }))
        ),
    'updateTablesState (remove)': (db) =>
        db.updateTablesState((tables) =>
            tables.filter(({ id }) => id !== 'users')
        ),
    createField: (db) => db.createField('users'),
    'updateField (primary key)': (db) =>
        db.updateField('users', 'users_ref', { primaryKey: true }),
    removeField: (db) => db.removeField('orders', 'orders_ref'),
    createIndex: (db) => db.createIndex('users'),
    updateIndex: (db) => db.updateIndex('users', 'users_idx', { unique: true }),
    removeIndex: (db) => db.removeIndex('users', 'users_idx'),
    createCheckConstraint: (db) => db.createCheckConstraint('users'),
    updateCheckConstraint: (db) =>
        db.updateCheckConstraint('users', 'users_check', {
            expression: 'true',
        }),
    removeCheckConstraint: (db) =>
        db.removeCheckConstraint('users', 'users_check'),
    createRelationship: (db) =>
        db.createRelationship({
            sourceTableId: 'logs',
            sourceFieldId: 'logs_ref',
            targetTableId: 'users',
            targetFieldId: 'users_id',
        }),
    updateRelationship: (db) =>
        db.updateRelationship('rel', {
            onDelete: 'set null',
            onUpdate: undefined,
        }),
    removeRelationships: (db) => db.removeRelationships(['rel']),
    createDependency: (db) =>
        db.createDependency({ tableId: 'orders', dependentTableId: 'logs' }),
    removeDependencies: (db) => db.removeDependencies(['dep']),
    createArea: (db) => db.createArea(),
    updateArea: (db) => db.updateArea('area', { x: 99, name: 'Sales' }),
    removeArea: (db) => db.removeArea('area'),
    createNote: (db) => db.createNote({ content: 'new' }),
    updateNote: (db) => db.updateNote('note', { content: 'changed' }),
    removeNote: (db) => db.removeNote('note'),
    createCustomType: (db) => db.createCustomType(),
    updateCustomType: (db) => db.updateCustomType('type', { values: ['paid'] }),
    'updateCustomType (rename)': (db) =>
        db.updateCustomType('type', { name: 'state' }),
    removeCustomType: (db) => db.removeCustomType('type'),
    addDiagramElements: (db) =>
        db.addDiagramElements({
            tables: [sampleTable('a', { parentAreaId: 'area2' })],
            areas: [{ ...area, id: 'area2' }],
            notes: [{ ...note, id: 'note2' }],
            relationships: [
                { ...relationship, id: 'rel2', sourceTableId: 'a' },
            ],
        }),
    removeDiagramElements: (db) =>
        db.removeDiagramElements({
            tableIds: ['users'],
            areaIds: ['area'],
            noteIds: ['note'],
        }),
};

describe('DiagramProvider', () => {
    it.each(Object.entries(actions))(
        '%s is one undo step, reversible and stored',
        async (_name, action) => {
            const t = await setup();
            const before = t.shown();

            await t.run(action);
            const after = t.shown();
            expect(after).not.toEqual(before);
            expect(inIdOrder(t.stored())).toEqual(inIdOrder(after));

            await t.undo();
            expect(t.shown()).toEqual(before);
            expect(inIdOrder(t.stored())).toEqual(inIdOrder(before));
            expect(t.result.current.history.hasUndo).toBe(false);

            await t.redo();
            expect(t.shown()).toEqual(after);
            expect(inIdOrder(t.stored())).toEqual(inIdOrder(after));
            expect(t.result.current.history.hasRedo).toBe(false);
        }
    );

    it('removes what is attached to removed elements', async () => {
        const t = await setup();
        await t.run((db) => db.removeDiagramElements({ tableIds: ['users'] }));
        expect(t.shown().relationships).toEqual([]);
        expect(t.shown().dependencies).toEqual([]);

        await t.undo();
        await t.run((db) => db.removeArea('area'));
        expect(t.shown().tables![0].parentAreaId).toBeNull();

        await t.undo();
        await t.run((db) => db.removeField('orders', 'orders_ref'));
        expect(t.shown().relationships).toEqual([]);
        expect(t.shown().tables![1].indexes.map(({ id }) => id)).toEqual([
            'orders_pk',
        ]);
    });

    it('renames the columns of a custom type together with it', async () => {
        const t = await setup();
        const typeOf = () => t.shown().tables![0].fields[1].type.name;
        await t.run((db) =>
            db.updateField('users', 'users_ref', {
                type: { id: 'status', name: 'status' },
            })
        );
        await t.run((db) => db.updateCustomType('type', { name: 'state' }));
        expect(typeOf()).toBe('state');
        expect(t.stored()).toEqual(t.shown());

        await t.undo();
        expect(typeOf()).toBe('status');
        expect(t.shown().customTypes![0].name).toBe('status');
    });

    it('builds edits made from one stale closure on each other', async () => {
        const t = await setup();
        await t.run(async (db) => {
            await db.updateField('users', 'users_id', { name: 'a' });
            await db.updateField('users', 'users_ref', { name: 'b' });
            await db.updateTable('users', { name: 'people' });
        });

        const [users] = t.stored().tables!;
        expect(users.fields.map(({ name }) => name)).toEqual(['a', 'b']);
        expect(users.name).toBe('people');
        expect(await t.undoAll()).toBe(3);
        expect(t.shown()).toEqual(contentOf(createSampleDiagram()));
    });

    it('stores the last of many edits that were not awaited', async () => {
        const t = await setup();
        await t.run(async (db) => {
            for (let i = 1; i <= 50; i++) {
                db.updateTable('users', { x: i });
                if (i % 10 === 0) await Promise.resolve();
            }
        });
        expect(t.stored().tables![0].x).toBe(50);
    });

    it('undoes all changes of one gesture together', async () => {
        const t = await setup();
        await t.run((db) =>
            Promise.all([
                db.updateTablesState(
                    (tables) => tables.map((t) => ({ ...t, x: t.x + 10 })),
                    { updateHistory: false }
                ),
                db.updateArea('area', { x: 10 }),
                db.updateNote('note', { x: 10 }),
            ])
        );
        expect(await t.undoAll()).toBe(1);
        expect(t.shown()).toEqual(contentOf(createSampleDiagram()));
    });

    it('keeps edits without history when undoing an earlier step', async () => {
        const t = await setup();
        await t.run((db) =>
            db.updateTablesState((tables) =>
                tables.map((table) => ({ ...table, x: 77 }))
            )
        );
        await t.run((db) =>
            db.updateTable(
                'orders',
                { parentAreaId: 'area' },
                { updateHistory: false }
            )
        );
        await t.undo();
        expect(t.shown().tables![1]).toMatchObject({
            x: 10,
            parentAreaId: 'area',
        });
    });

    it('records and writes nothing when nothing changed', async () => {
        const t = await setup();
        await t.run((db) => db.updateTable('users', { name: 'users' }));
        await t.run((db) => db.removeNotes(['unknown']));
        expect(t.result.current.history.hasUndo).toBe(false);
        expect(t.control.writes).toBe(0);
    });

    it('clears the redo stack on a new edit', async () => {
        const t = await setup();
        await t.run((db) => db.updateDiagramName('A'));
        await t.undo();
        expect(t.result.current.history.hasRedo).toBe(true);
        await t.run((db) => db.updateNote('note', { x: 5 }));
        expect(t.result.current.history.hasRedo).toBe(false);
    });

    it('takes several steps back within one event', async () => {
        const t = await setup();
        await t.run((db) => db.updateDiagramName('A'));
        await t.run((db) => db.updateDiagramName('B'));
        await act(async () => {
            t.result.current.history.undo();
            t.result.current.history.undo();
        });
        expect(t.shown().name).toBe('Shop');
    });

    it('limits the number of undo steps', async () => {
        const t = await setup();
        for (let i = 0; i < MAX_UNDO_STEPS + 5; i++) {
            await t.run((db) => db.updateDiagramName(`Name ${i}`));
        }
        expect(await t.undoAll()).toBe(MAX_UNDO_STEPS);
        expect(t.shown().name).toBe('Name 4');
    });

    it('does not carry undo steps over to another diagram', async () => {
        const t = await setup(createSampleDiagram({ id: 'other', name: 'B' }));
        await t.run((db) => db.updateDiagramName('A'));
        await t.run((db) => db.loadDiagram('other'));
        expect(t.result.current.history.hasUndo).toBe(false);
        expect(t.stored().name).toBe('A');
        expect(t.stored('other').name).toBe('B');
    });

    it('shows diagrams from before the redesign in the new colours', async () => {
        const earlier = createSampleDiagram({ id: 'earlier' });
        const t = await setup({
            ...earlier,
            notes: earlier.notes?.map((note) => ({
                ...note,
                color: '#ffe374',
            })),
        });
        await t.run((db) => db.loadDiagram('earlier'));
        expect(t.shown().notes?.map(({ color }) => color)).toEqual([
            'var(--color-tag-2)',
        ]);
        expect(t.shown().tables).toEqual(earlier.tables);
        expect(t.result.current.history.hasUndo).toBe(false);
    });

    it('does not take the content of another diagram', async () => {
        const t = await setup(createSampleDiagram({ id: 'other' }));
        await t.run((db) => db.loadDiagram('other'));
        await t.run((db) =>
            db.updateDiagramData(createSampleDiagram({ tables: [] }))
        );
        expect(t.shown()).toEqual(
            contentOf(createSampleDiagram({ id: 'other' }))
        );
        expect(t.control.writes).toBe(0);
    });

    it('shows the diagram requested last when loads overlap', async () => {
        const t = await setup(createSampleDiagram({ id: 'other' }));
        const { getDiagram } = t.storage;
        let finishSlowLoad = () => {};
        t.storage.getDiagram = async (id) => {
            if (id === 'diagram') {
                await new Promise<void>((resolve) => {
                    finishSlowLoad = resolve;
                });
            }
            return getDiagram(id);
        };
        await t.run(async (db) => {
            const slow = db.loadDiagram('diagram');
            await db.loadDiagram('other');
            finishSlowLoad();
            await slow;
        });
        expect(t.shown().id).toBe('other');
    });

    it('reports a failure, keeps the edit and saves it later', async () => {
        const t = await setup();
        t.control.failure = new DOMException('full', 'QuotaExceededError');

        await t.run((db) => db.updateDiagramName('Unsaved'));
        expect(t.shown().name).toBe('Unsaved');
        expect(t.stored().name).toBe('Shop');
        expect(t.result.current.status.status).toBe('error');
        expect(t.result.current.status.errorMessage).toBeTruthy();

        t.control.failure = null;
        await t.run((db) => db.updateDiagramUpdatedAt());
        expect(t.stored().name).toBe('Unsaved');
        expect(t.result.current.status).toMatchObject({
            status: 'saved',
            errorMessage: null,
            lastSavedAt: expect.any(Date),
        });
    });

    it('reports saving while a write is running', async () => {
        const t = await setup();
        let saved: Promise<void> | undefined;
        act(() => {
            saved = t.result.current.db.updateDiagramName('A');
        });
        expect(t.result.current.status.status).toBe('saving');
        await act(async () => saved);
        expect(t.result.current.status.status).toBe('saved');
    });

    it('gives new elements names that are not taken', async () => {
        const t = await setup();
        await t.run(async (db) => {
            await db.createTable();
            await db.createTable();
            await db.removeTables(['users']);
            await db.createTable();
        });
        const names = t.shown().tables!.map(({ name }) => name);
        expect(new Set(names).size).toBe(names.length);

        // Equal names would make these one composite foreign key.
        const connect = (db: DiagramContext, targetFieldId: string) =>
            db.createRelationship({
                sourceTableId: 'logs',
                sourceFieldId: 'logs_ref',
                targetTableId: 'orders',
                targetFieldId,
            });
        await t.run(async (db) => {
            await connect(db, 'orders_id');
            await connect(db, 'orders_ref');
        });
        expect(t.shown().relationships!.map(({ name }) => name)).toEqual([
            'logs_logs_ref_fk',
            'logs_logs_ref_fk_2',
        ]);
    });

    it.each([
        ['users_id', 'orders_ref', 'one', 'many'],
        // The way a foreign key is written: orders.ref references users.id
        ['orders_ref', 'users_id', 'many', 'one'],
        ['users_id', 'orders_id', 'one', 'one'],
        ['users_ref', 'orders_ref', 'one', 'many'],
    ])(
        'puts the foreign key of a new relationship %s > %s on the right side',
        async (source, target, sourceCardinality, targetCardinality) => {
            const t = await setup();
            await t.run(async (db) => {
                await db.createRelationship({
                    sourceTableId: source.split('_')[0],
                    sourceFieldId: source,
                    targetTableId: target.split('_')[0],
                    targetFieldId: target,
                });
            });
            expect(t.shown().relationships!.at(-1)).toMatchObject({
                sourceFieldId: source,
                targetFieldId: target,
                sourceCardinality,
                targetCardinality,
            });
        }
    );

    it('deletes the open diagram', async () => {
        const t = await setup();
        await t.run((db) => db.updateDiagramName('A'));
        await t.run((db) => db.deleteDiagram());
        expect(t.diagrams.size).toBe(0);
        expect(t.result.current.db.diagramId).toBe('');
        expect(t.result.current.history.hasUndo).toBe(false);
    });
});
