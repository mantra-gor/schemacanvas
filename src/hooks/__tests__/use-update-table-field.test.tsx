import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
    createSampleDiagram,
    sampleTable,
} from '@/context/diagram-context/__tests__/sample-diagram';
import { DiagramProvider } from '@/context/diagram-context/diagram-provider';
import { DiffProvider } from '@/context/diff-context/diff-provider';
import { HistoryProvider } from '@/context/history-context/history-provider';
import { RedoUndoStackProvider } from '@/context/history-context/redo-undo-stack-provider';
import { createMemoryStorage } from '@/context/storage-context/__tests__/memory-storage';
import { storageContext } from '@/context/storage-context/storage-context';
import { DatabaseType } from '@/lib/domain/database-type';
import type { DBField } from '@/lib/domain/db-field';
import { useDiagram } from '../use-diagram';
import { useHistory } from '../use-history';
import { useUpdateTableField } from '../use-update-table-field';

const fallbackTable = sampleTable('users');

const setup = async (
    attributes: Partial<DBField> = {},
    databaseType = DatabaseType.POSTGRESQL
) => {
    const table = sampleTable('users');
    table.fields[0] = { ...table.fields[0], ...attributes };
    const fieldId = table.fields[0].id;
    const { storage } = createMemoryStorage([
        createSampleDiagram({
            databaseType,
            tables: [table],
            relationships: [],
            dependencies: [],
        }),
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
            const current = db.tables[0] ?? fallbackTable;
            const field = current.fields.find(({ id }) => id === fieldId)!;
            return {
                db,
                field,
                history: useHistory(),
                editor: useUpdateTableField(current, field),
                otherEditor: useUpdateTableField(current, current.fields[1]),
            };
        },
        { wrapper }
    );
    await act(async () => {
        await result.current.db.loadDiagram('diagram');
    });
    return result;
};

describe('useUpdateTableField', () => {
    it('corrects a nullable primary key without trapping undo', async () => {
        const result = await setup({ primaryKey: true, nullable: true });

        await waitFor(() => expect(result.current.field.nullable).toBe(false));
        expect(result.current.history.hasUndo).toBe(false);

        // An edit recorded together with the invalid state can be left again
        await act(async () =>
            result.current.db.updateField('users', result.current.field.id, {
                comments: 'edited',
                nullable: true,
            })
        );
        await waitFor(() => expect(result.current.field.nullable).toBe(false));
        await act(async () => result.current.history.undo());

        expect(result.current.field.comments ?? null).toBeNull();
        expect(result.current.history.hasUndo).toBe(false);
    });

    it('keeps a column unique only while it is the whole primary key', async () => {
        const result = await setup();
        const isUnique = () => result.current.field.unique;
        const other = result.current.db.tables[0].fields[1];
        expect(result.current.field.primaryKey).toBe(true);
        expect(isUnique()).toBe(true);

        // A second column joins the key, then leaves it again
        await act(async () =>
            result.current.otherEditor.handlePrimaryKeyToggle(true)
        );
        await waitFor(() => expect(isUnique()).toBe(false));
        expect(
            result.current.db.tables[0].fields.map((f) => f.primaryKey)
        ).toEqual([true, true]);
        await act(async () =>
            result.current.otherEditor.handlePrimaryKeyToggle(false)
        );
        await waitFor(() => expect(isUnique()).toBe(true));
        expect(
            result.current.db.tables[0].fields.find(({ id }) => id === other.id)
        ).toMatchObject({ primaryKey: false, unique: false });

        await act(async () =>
            result.current.editor.handlePrimaryKeyToggle(false)
        );
        await waitFor(() => expect(isUnique()).toBe(false));
        await act(async () => result.current.history.undo());
        expect(result.current.field).toMatchObject({
            primaryKey: true,
            unique: true,
        });
    });

    it('shows the old name again after undoing a rename', async () => {
        const result = await setup();
        const oldName = result.current.field.name;

        act(() => result.current.editor.handleNameChange('renamed'));
        await waitFor(() => expect(result.current.field.name).toBe('renamed'));
        expect(result.current.editor.fieldName).toBe('renamed');

        await act(async () => result.current.history.undo());
        expect(result.current.editor.fieldName).toBe(oldName);
    });

    it('never saves an empty name', async () => {
        const result = await setup();
        const oldName = result.current.field.name;

        act(() => result.current.editor.handleNameChange('  '));
        await act(() => new Promise((resolve) => setTimeout(resolve, 350)));
        expect(result.current.field.name).toBe(oldName);

        act(() => result.current.editor.handleNameBlur());
        expect(result.current.editor.fieldName).toBe(oldName);
    });

    describe('changing the type', () => {
        const int = { id: 'int', name: 'int' };
        const { MYSQL, POSTGRESQL } = DatabaseType;

        it('takes a type that is typed in with its details', async () => {
            const result = await setup({ type: int }, MYSQL);
            const typed: [string, string, Partial<DBField>][] = [
                [
                    'INT UNSIGNED',
                    'int unsigned',
                    { type: { id: 'int', name: 'int unsigned' } },
                ],
                [
                    'datetime(3)',
                    'datetime(3)',
                    { type: { id: 'datetime', name: 'datetime(3)' } },
                ],
                [
                    'decimal(10,2) unsigned',
                    'decimal(10, 2) unsigned',
                    {
                        type: { id: 'decimal', name: 'decimal unsigned' },
                        precision: 10,
                        scale: 2,
                    },
                ],
            ];
            for (const [text, label, attributes] of typed) {
                const option = result.current.editor.createTypeOption(text);
                expect(option).toMatchObject({ value: text, label });

                await act(async () =>
                    result.current.editor.handleDataTypeChange(option!.value)
                );
                expect(result.current.field).toMatchObject(attributes);
                expect(result.current.editor.fieldTypeText).toBe(label);
            }
            // The sizes of the last type do not stay behind
            await act(async () =>
                result.current.editor.handleDataTypeChange('bigint unsigned')
            );
            expect(result.current.field.precision ?? null).toBeNull();
            expect(result.current.editor.fieldTypeText).toBe('bigint unsigned');
        });

        it('does not offer unfinished or unknown types', async () => {
            const result = await setup({ type: int }, MYSQL);
            const { createTypeOption } = result.current.editor;
            for (const text of ['decimal(10', "enum('a", 'nonsense', '???']) {
                expect(createTypeOption(text)).toBeUndefined();
            }
        });

        it('takes types that users add to the database', async () => {
            const result = await setup({ type: int }, POSTGRESQL);
            const { createTypeOption, handleDataTypeChange } =
                result.current.editor;
            const option = createTypeOption('order_state[]');
            expect(option?.label).toBe('order_state[]');

            await act(async () => handleDataTypeChange(option!.value));
            expect(result.current.field).toMatchObject({
                type: { id: 'order_state', name: 'order_state' },
                isArray: true,
            });
        });

        it('keeps auto increment and the default when they still fit', async () => {
            const result = await setup(
                {
                    type: int,
                    nullable: false,
                    increment: true,
                    default: '1',
                },
                MYSQL
            );
            const change = (type: string) =>
                act(async () =>
                    result.current.editor.handleDataTypeChange(type)
                );

            await change('int unsigned');
            expect(result.current.field.increment).toBe(true);
            expect(result.current.field.default).toBe('1');

            await change('bigint');
            expect(result.current.field.increment).toBe(true);
            expect(result.current.field.default ?? null).toBeNull();

            await change('text');
            expect(result.current.field.increment ?? false).toBe(false);

            await act(async () => result.current.history.undo());
            await act(async () => result.current.history.undo());
            expect(result.current.field).toMatchObject({
                type: { id: 'int', name: 'int unsigned' },
                increment: true,
                default: '1',
            });
        });
    });
});
