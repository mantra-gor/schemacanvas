import React from 'react';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import {
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { CodeSnippetProps } from '@/components/code-snippet/code-snippet';
import type { DiagramContext } from '@/context/diagram-context/diagram-context';
import { DiagramProvider } from '@/context/diagram-context/diagram-provider';
import {
    createSampleDiagram,
    sampleTable,
} from '@/context/diagram-context/__tests__/sample-diagram';
import { DiffProvider } from '@/context/diff-context/diff-provider';
import { useDiff } from '@/context/diff-context/use-diff';
import { RedoUndoStackProvider } from '@/context/history-context/redo-undo-stack-provider';
import { createMemoryStorage } from '@/context/storage-context/__tests__/memory-storage';
import { storageContext } from '@/context/storage-context/storage-context';
import { useToast } from '@/components/toast/use-toast';
import { useDiagram } from '@/hooks/use-diagram';
import { importDBML } from '@/lib/dbml/dbml-import/dbml-import';
import { DatabaseType } from '@/lib/domain/database-type';
import { setDBMLDraft } from '../dbml-drafts';
import { DBMLEditor } from '../dbml-editor';

vi.mock('react-i18next', () => {
    const t = (key: string) => key;
    return { useTranslation: () => ({ t }) };
});

// The code editor needs a real browser: a text field takes its place.
vi.mock('@/components/code-snippet/code-snippet', () => ({
    CodeSnippet: ({ code, actions, editorProps }: CodeSnippetProps) => (
        <>
            <textarea
                aria-label="DBML"
                value={code}
                readOnly={editorProps?.options?.readOnly}
                onChange={(event) =>
                    editorProps?.onChange?.(event.target.value, {} as never)
                }
            />
            {actions?.map(({ label, onClick, disabled }) => (
                <button key={label} onClick={onClick} disabled={disabled}>
                    {label}
                </button>
            ))}
        </>
    ),
}));

const EXTRA = '\nTable "public"."extra" {\n  "id" bigint [pk, not null]\n}\n';
const SECOND = EXTRA.replace('extra', 'second');

const setup = async () => {
    const memory = createMemoryStorage([
        createSampleDiagram(),
        createSampleDiagram({
            id: 'other',
            name: 'Other',
            tables: [sampleTable('invoices')],
            relationships: [],
            dependencies: [],
        }),
    ]);

    let db!: DiagramContext;
    let hasDiff = false;
    let toastTitles: unknown[] = [];
    let isPanelOpen = true;
    const App = () => {
        db = useDiagram();
        hasDiff = useDiff().hasDiff;
        toastTitles = useToast().toasts.map(({ title }) => title);
        return isPanelOpen ? <DBMLEditor key={db.diagramId} /> : null;
    };
    const app = () => (
        <storageContext.Provider value={memory.storage}>
            <RedoUndoStackProvider>
                <DiffProvider>
                    <DiagramProvider>
                        <App />
                    </DiagramProvider>
                </DiffProvider>
            </RedoUndoStackProvider>
        </storageContext.Provider>
    );
    const { rerender } = render(app());

    const run = (action: (db: DiagramContext) => unknown) =>
        act(async () => {
            await action(db);
        });
    const press = (label: string) =>
        act(async () => {
            fireEvent.click(screen.getByText(label));
        });
    const editor = () => screen.getByLabelText<HTMLTextAreaElement>('DBML');

    await run((db) => db.loadDiagram('diagram'));

    return {
        run,
        press,
        editor,
        type: (text: string) =>
            fireEvent.change(editor(), { target: { value: text } }),
        /** Long enough for the preview */
        wait: () => act(async () => vi.advanceTimersByTimeAsync(1500)),
        showPanel: (isShown: boolean) =>
            act(async () => {
                isPanelOpen = isShown;
                rerender(app());
            }),
        state: () => ({
            open: db.diagramId,
            readonly: db.readonly,
            hasDiff,
            canvas: db.tables.map(({ name }) => name).sort(),
        }),
        toasts: () => toastTitles,
        stored: (id = 'diagram') =>
            memory.diagrams
                .get(id)!
                .tables!.map(({ name }) => name)
                .sort(),
    };
};

describe('DBMLEditor', () => {
    // The parser is loaded on first use, which takes real time.
    beforeAll(async () => {
        await importDBML(EXTRA, { databaseType: DatabaseType.POSTGRESQL });
    });
    beforeEach(() => {
        vi.useFakeTimers();
    });
    afterEach(() => {
        cleanup();
        setDBMLDraft('diagram', undefined);
        vi.useRealTimers();
    });

    it('previews an edit and stores it when it is accepted', async () => {
        const t = await setup();
        await t.press('Edit');
        t.type(t.editor().value + EXTRA);
        await t.wait();
        expect(t.state()).toMatchObject({
            readonly: true,
            hasDiff: true,
            canvas: ['extra', 'logs', 'orders', 'users'],
        });
        expect(t.stored()).toEqual(['logs', 'orders', 'users']);

        await t.press('Accept Changes');
        await t.wait();
        expect(t.stored()).toEqual(['extra', 'logs', 'orders', 'users']);
        expect(t.state()).toMatchObject({ readonly: false, hasDiff: false });
        expect(t.editor().value).toContain('"extra"');
        expect(screen.getByText('Edit')).toBeTruthy();
    });

    it('accepts what was typed after the preview', async () => {
        const t = await setup();
        await t.press('Edit');
        t.type(t.editor().value + EXTRA);
        await t.wait();
        t.type(t.editor().value + SECOND);
        await t.press('Accept Changes');
        expect(t.stored()).toEqual([
            'extra',
            'logs',
            'orders',
            'second',
            'users',
        ]);

        // The preview that was still waiting does not come any more.
        await t.wait();
        expect(t.state()).toMatchObject({
            readonly: false,
            hasDiff: false,
            canvas: t.stored(),
        });
    });

    it.each(['preview', 'no preview yet'])(
        'ends the edit when another diagram is opened (%s)',
        async (moment) => {
            const t = await setup();
            await t.press('Edit');
            t.type(t.editor().value + EXTRA);
            if (moment === 'preview') await t.wait();

            await t.run((db) => db.loadDiagram('other'));
            await t.wait();
            expect(t.state()).toEqual({
                open: 'other',
                readonly: false,
                hasDiff: false,
                canvas: ['invoices'],
            });
            expect(t.editor().value).not.toContain('extra');
            expect(screen.queryByText('Accept Changes')).toBeNull();
            expect(t.stored()).toEqual(['logs', 'orders', 'users']);
            expect(t.stored('other')).toEqual(['invoices']);
        }
    );

    it('keeps the canvas as it is stored when the panel is left', async () => {
        const t = await setup();
        await t.press('Edit');
        t.type(`${t.editor().value}// nothing new`);
        await t.wait();
        expect(t.state()).toMatchObject({ readonly: true, hasDiff: false });

        // Typed back: the canvas can be edited, and the text follows it.
        t.type(t.editor().value.replace('// nothing new', ''));
        await t.wait();
        expect(t.state().readonly).toBe(false);
        await t.run((db) => db.removeTable('logs'));
        expect(t.editor().value).not.toContain('"logs"');

        t.type(t.editor().value + EXTRA);
        await t.wait();
        expect(t.state().canvas).toEqual(['extra', 'orders', 'users']);
        await t.showPanel(false);
        expect(t.state()).toMatchObject({
            readonly: false,
            hasDiff: false,
            canvas: ['orders', 'users'],
        });
        expect(t.stored()).toEqual(['orders', 'users']);
    });

    it('goes on with an edit after a look at something else', async () => {
        const t = await setup();
        await t.press('Edit');
        t.type(t.editor().value + EXTRA);
        await t.showPanel(false);
        // Where a table is does not matter for the text
        await t.run((db) => db.updateTable('users', { x: 300 }));
        await t.run((db) => db.loadDiagram('other'));
        await t.showPanel(true);
        expect(t.editor().value).not.toContain('"extra"');

        await t.run((db) => db.loadDiagram('diagram'));
        expect(t.editor().value).toContain('"extra"');
        await t.press('Accept Changes');
        expect(t.stored()).toEqual(['extra', 'logs', 'orders', 'users']);

        await t.showPanel(false);
        await t.showPanel(true);
        expect(screen.getByText('Edit')).toBeTruthy();
    });

    it('drops an edit of tables that were changed since', async () => {
        const t = await setup();
        await t.press('Edit');
        t.type(t.editor().value + EXTRA);
        await t.showPanel(false);
        await t.run((db) => db.updateTable('users', { name: 'people' }));
        await t.showPanel(true);
        expect(t.editor().value).toContain('"people"');
        expect(t.editor().value).not.toContain('"extra"');
        expect(t.toasts()).toEqual(['dbml_editor.edit_discarded.title']);
    });

    it('applies nothing while the text has an error', async () => {
        const t = await setup();
        await t.press('Edit');
        t.type(`${t.editor().value}\nTable {`);
        await t.press('Accept Changes');
        expect(screen.getByText('Syntax Error')).toBeTruthy();
        expect(screen.getByText('Accept Changes')).toHaveProperty(
            'disabled',
            true
        );
        expect(t.stored()).toEqual(['logs', 'orders', 'users']);

        await t.press('Undo Changes');
        expect(screen.queryByText('Syntax Error')).toBeNull();
        expect(t.editor().value).not.toContain('Table {');
        expect(t.state().readonly).toBe(false);
    });
});
