import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createSampleDiagram } from '@/context/diagram-context/__tests__/sample-diagram';
import type { InspectedObject } from '@/context/layout-context/layout-context';
import { renderInspector } from './render-inspector';

const heading = () => {
    const element = screen.getByRole('heading', { level: 2 });
    return element.querySelector('input')?.value ?? element.textContent;
};

const objects: [InspectedObject, string][] = [
    [{ kind: 'table', id: 'orders' }, 'orders'],
    [{ kind: 'relationship', id: 'rel' }, 'orders_user_fk'],
    [{ kind: 'dependency', id: 'dep' }, 'logs → users'],
    [{ kind: 'area', id: 'area' }, 'Area 1'],
    [{ kind: 'note', id: 'note' }, 'hello'],
    [{ kind: 'customType', id: 'type' }, 'status'],
];

describe('Inspector', () => {
    it('is about the diagram while nothing is selected', async () => {
        await renderInspector();
        expect(heading()).toBe('Shop');
        const tables = screen.getByText('Tables').parentElement!;
        expect(within(tables).getByText('3')).toBeTruthy();
    });

    it.each(objects)('shows the properties of a %o', async (object, name) => {
        await renderInspector(object);
        expect(heading()).toBe(name);
    });

    it('shows the diagram while the inspected object is deleted', async () => {
        const { app, undo, settle } = await renderInspector({
            kind: 'table',
            id: 'orders',
        });
        void app.db.removeTable('orders');
        await settle();
        expect(heading()).toBe('Shop');

        await undo();
        expect(heading()).toBe('orders');
    });

    it('takes a new name with Enter, and the old one back with Escape', async () => {
        const { app, settle } = await renderInspector({
            kind: 'table',
            id: 'orders',
        });
        const name = screen.getByRole('textbox', { name: 'Table' });
        const enter = async (value: string, key: string) => {
            name.focus();
            fireEvent.change(name, { target: { value } });
            fireEvent.keyDown(name, { key });
            await settle();
            return [app.db.getTable('orders')?.name, heading()];
        };
        expect(await enter('purchases', 'Escape')).toEqual([
            'orders',
            'orders',
        ]);
        expect(await enter('  ', 'Enter')).toEqual(['orders', 'orders']);
        expect(await enter(' purchases ', 'Enter')).toEqual([
            'purchases',
            'purchases',
        ]);
    });

    it('deletes a composite key as one, and undoes it in one step', async () => {
        const [relationship] = createSampleDiagram().relationships!;
        const { app, undo, settle } = await renderInspector(
            { kind: 'relationship', id: 'rel' },
            {
                diagram: {
                    relationships: [
                        relationship,
                        {
                            ...relationship,
                            id: 'rel2',
                            sourceFieldId: 'orders_id',
                            targetFieldId: 'users_ref',
                        },
                    ],
                },
            }
        );
        expect(screen.getByText('users_id')).toBeTruthy();
        expect(screen.getByText('users_ref')).toBeTruthy();

        fireEvent.keyDown(
            screen.getByRole('button', { name: 'More actions' }),
            {
                key: 'Enter',
            }
        );
        fireEvent.click(
            screen.getByRole('menuitem', { name: 'Delete relationship' })
        );
        await settle();
        expect(app.db.relationships).toEqual([]);

        await undo();
        expect(app.db.relationships.map(({ id }) => id)).toEqual([
            'rel',
            'rel2',
        ]);
    });

    it.each(objects)(
        'only shows a %o in a read-only diagram',
        async (object) => {
            await renderInspector(object, { readonly: true });
            const isLocked = (control: Element) =>
                control.hasAttribute('disabled') ||
                control.hasAttribute('readonly') ||
                control.getAttribute('aria-readonly') === 'true';

            const checkControls = () => {
                const controls = ['textbox', 'spinbutton', 'checkbox', 'radio'];
                controls
                    .flatMap((role) => screen.queryAllByRole(role))
                    .concat(screen.queryAllByRole('combobox'))
                    .forEach((control) => {
                        expect(isLocked(control), control.outerHTML).toBe(true);
                    });
                expect(
                    screen.queryAllByRole('button', {
                        name: /^(Add|Delete|Remove|Reorder|Switch|Change)\b/,
                    })
                ).toEqual([]);
            };
            checkControls();
            for (const tab of screen.queryAllByRole('tab')) {
                fireEvent.mouseDown(tab, { button: 0 });
                screen
                    .queryAllByRole('button', { expanded: false })
                    .filter((button) => !button.hasAttribute('aria-haspopup'))
                    .forEach((button) => fireEvent.click(button));
                checkControls();
            }
        }
    );
});
