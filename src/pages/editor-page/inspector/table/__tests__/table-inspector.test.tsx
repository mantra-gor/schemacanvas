import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { sampleTable } from '@/context/diagram-context/__tests__/sample-diagram';
import type { IndexType } from '@/lib/domain/db-index';
import { renderInspector } from '../../__tests__/render-inspector';

const openTab = (name: string) =>
    fireEvent.mouseDown(screen.getByRole('tab', { name: new RegExp(name) }), {
        button: 0,
    });

describe('the columns of a table', () => {
    const setup = async () => {
        const inspector = await renderInspector({
            kind: 'table',
            id: 'orders',
        });
        const names = () =>
            within(screen.getByRole('list'))
                .getAllByRole<HTMLInputElement>('textbox')
                .map(({ value }) => value);
        const columns = () =>
            inspector.app.db.getTable('orders')!.fields.map(({ name }) => name);
        return { ...inspector, names, columns };
    };

    it('go on with Enter, which adds a column after the last one', async () => {
        const { names, columns, undo, settle } = await setup();
        const nameOf = (value: string) =>
            within(screen.getByRole('list')).getByDisplayValue(value);
        expect(names()).toEqual(['orders_id', 'orders_ref']);

        fireEvent.keyDown(nameOf('orders_id'), { key: 'Enter' });
        await settle();
        expect(document.activeElement).toBe(nameOf('orders_ref'));

        fireEvent.change(nameOf('orders_ref'), { target: { value: 'buyer' } });
        fireEvent.keyDown(nameOf('buyer'), { key: 'Enter' });
        await settle();
        expect(columns()).toEqual(['orders_id', 'buyer', 'field_3']);
        expect(document.activeElement).toBe(nameOf('field_3'));

        // The new column and the name are two steps
        await undo();
        expect(columns()).toEqual(['orders_id', 'buyer']);
        await undo();
        expect(columns()).toEqual(['orders_id', 'orders_ref']);
        expect(names()).toEqual(['orders_id', 'orders_ref']);
    });

    it('lead from a foreign key to its relationship', async () => {
        const { app } = await setup();
        fireEvent.click(
            screen.getByRole('button', {
                name: 'Foreign key to users.users_id',
            })
        );
        expect(app.layout.inspected).toEqual({
            kind: 'relationship',
            id: 'rel',
        });
    });
});

describe('the indexes of a table', () => {
    const setup = async (type: IndexType, fieldTypes: string[]) => {
        const table = sampleTable('users');
        table.fields = fieldTypes.map((name, i) => ({
            ...table.fields[1],
            id: `f${i}`,
            name: `f${i}`,
            type: { id: name, name },
        }));
        table.indexes = [
            { ...table.indexes[1], type, fieldIds: ['f0'], name: 'by_f0' },
        ];
        const { app, settle } = await renderInspector(
            { kind: 'table', id: 'users' },
            {
                diagram: {
                    tables: [table],
                    relationships: [],
                    dependencies: [],
                },
            }
        );
        openTab('Indexes');
        fireEvent.click(screen.getByRole('button', { name: /by_f0/ }));
        const choose = async (name: string) => {
            fireEvent.click(screen.getByRole('combobox', { name: 'Columns' }));
            fireEvent.click(await screen.findByRole('option', { name }));
            await settle();
        };
        return { choose, index: () => app.db.getTable('users')!.indexes[0] };
    };

    it('keep the column chosen last when the index is a hash', async () => {
        const { choose, index } = await setup('hash', ['bigint', 'bigint']);
        await choose('f1');
        expect(index()).toMatchObject({ type: 'hash', fieldIds: ['f1'] });
    });

    it('become a B-tree when GIN cannot have the columns', async () => {
        const { choose, index } = await setup('gin', ['jsonb', 'bigint']);
        await choose('f1');
        expect(index()).toMatchObject({
            type: 'btree',
            fieldIds: ['f0', 'f1'],
        });
    });

    it('only show the primary key, which follows the columns', async () => {
        await renderInspector({ kind: 'table', id: 'users' });
        openTab('Indexes');
        const [primaryKey, index] = screen.getAllByRole('listitem');
        expect(primaryKey.textContent).toContain('users_id');
        expect(within(primaryKey).getByText('PK')).toBeTruthy();
        expect(within(primaryKey).queryByRole('button')).toBeNull();
        expect(within(index).getByRole('button')).toBeTruthy();
    });
});

describe('the tabs of a table', () => {
    it('stay on the same page for the next table, if it has that page', async () => {
        const view = sampleTable('logs', {
            isView: true,
            checkConstraints: [],
        });
        const { inspect } = await renderInspector(
            { kind: 'table', id: 'users' },
            {
                diagram: {
                    tables: [sampleTable('users'), sampleTable('orders'), view],
                },
            }
        );
        const activeTab = () =>
            screen
                .getAllByRole('tab')
                .find((tab) => tab.getAttribute('aria-selected') === 'true')
                ?.textContent;
        openTab('Indexes');
        await inspect({ kind: 'table', id: 'orders' });
        expect(activeTab()).toContain('Indexes');

        // A view has no indexes
        await inspect({ kind: 'table', id: 'logs' });
        expect(activeTab()).toContain('Columns');
        await inspect({ kind: 'table', id: 'orders' });
        expect(activeTab()).toContain('Indexes');
    });
});
