import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { TooltipProvider } from '@/components/tooltip/tooltip';
import { AlertProvider } from '@/context/alert-context/alert-provider';
import { createSampleDiagram } from '@/context/diagram-context/__tests__/sample-diagram';
import { createMemoryStorage } from '@/context/storage-context/__tests__/memory-storage';
import { storageContext } from '@/context/storage-context/storage-context';
import { DatabaseType } from '@/lib/domain/database-type';
import '@/i18n/i18n';
import { getVisibleDiagrams, toggleSort } from '../diagram-list';
import { OpenDiagramDialog } from '../open-diagram-dialog';

const diagrams = [
    createSampleDiagram({ id: 'a', name: 'Shop', updatedAt: new Date(3) }),
    createSampleDiagram({
        id: 'b',
        name: 'blog 10',
        tables: [],
        databaseType: DatabaseType.MYSQL,
        updatedAt: new Date(2),
    }),
    createSampleDiagram({ id: 'c', name: 'Blog 9', updatedAt: new Date(1) }),
];

const Location = () => (
    <div data-testid="location">{useLocation().pathname}</div>
);

const setup = async () => {
    const memory = createMemoryStorage(diagrams);
    render(
        <MemoryRouter>
            <TooltipProvider>
                <storageContext.Provider value={memory.storage}>
                    <AlertProvider>
                        <OpenDiagramDialog dialog={{ open: true }} />
                        <Location />
                    </AlertProvider>
                </storageContext.Provider>
            </TooltipProvider>
        </MemoryRouter>
    );
    await screen.findByText('Shop');
    return { ...memory, user: userEvent.setup() };
};

const rowOf = (name: string) => screen.getByText(name).closest('tr')!;

describe('diagram list', () => {
    const summaries = diagrams.map((diagram) => ({
        ...diagram,
        tableCount: diagram.tables!.length,
    }));
    const ids = (...args: Parameters<typeof getVisibleDiagrams>) =>
        getVisibleDiagrams(...args).map(({ id }) => id);

    it('searches by name and sorts numbers in names naturally', () => {
        expect(
            ids(summaries, ' BLOG ', { key: 'name', descending: false })
        ).toEqual(['c', 'b']);
    });

    it('sorts by the other columns', () => {
        expect(
            ids(summaries, '', { key: 'updatedAt', descending: true })
        ).toEqual(['a', 'b', 'c']);
        expect(
            ids(summaries, '', { key: 'tableCount', descending: false })[0]
        ).toBe('b');
        expect(
            ids(summaries, '', { key: 'databaseType', descending: false })[0]
        ).toBe('b');
    });

    it('reverses the active column', () => {
        const sort = toggleSort({ key: 'name', descending: false }, 'name');
        expect(sort.descending).toBe(true);
        expect(toggleSort(sort, 'updatedAt').descending).toBe(true);
    });
});

describe('OpenDiagramDialog', () => {
    it('filters, reports no results, and opens with the keyboard', async () => {
        const { user } = await setup();
        const search = screen.getByRole('searchbox');

        await user.type(search, 'nothing');
        expect(screen.getByRole('status').textContent).toContain('nothing');

        await user.clear(search);
        await user.type(search, 'blog');
        expect(screen.queryByText('Shop')).toBeNull();

        rowOf('blog 10').focus();
        await user.keyboard('{ArrowDown}{Enter}');
        expect(screen.getByTestId('location').textContent).toBe('/diagrams/c');
    });

    it('renames, and leaves the name alone on Escape', async () => {
        const { user, diagrams } = await setup();

        rowOf('Shop').focus();
        await user.keyboard('{F2}');
        await user.keyboard('Ignored{Escape}');
        expect(diagrams.get('a')!.name).toBe('Shop');

        rowOf('Shop').focus();
        await user.keyboard('{F2}');
        await user.keyboard('Store{Enter}');
        await waitFor(() => expect(diagrams.get('a')!.name).toBe('Store'));
    });

    it('deletes only after confirmation', async () => {
        const { user, diagrams } = await setup();
        const deleteBlog = async (answer: string) => {
            await user.click(
                within(rowOf('blog 10')).getByRole('button', { hidden: true })
            );
            await user.click(
                await screen.findByRole('menuitem', { name: 'Delete' })
            );
            const alert = await screen.findByRole('alertdialog');
            await user.click(
                within(alert).getByRole('button', { name: answer })
            );
        };

        await deleteBlog('Cancel');
        expect(diagrams.has('b')).toBe(true);

        await deleteBlog('Delete');
        await waitFor(() => expect(screen.queryByText('blog 10')).toBeNull());
        expect(diagrams.has('b')).toBe(false);
    });
});
