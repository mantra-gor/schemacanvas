import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { sampleTable } from '@/context/diagram-context/__tests__/sample-diagram';
import { DatabaseType } from '@/lib/domain/database-type';
import type { DBField } from '@/lib/domain/db-field';
import { renderInspector } from '../../__tests__/render-inspector';

const SAVED = 500;

/** The table "users" with everything about its second column. */
const setup = async (
    attributes: Partial<DBField>,
    databaseType: DatabaseType
) => {
    const table = sampleTable('users');
    table.fields[1] = { ...table.fields[1], ...attributes };
    const { app, settle } = await renderInspector(
        { kind: 'table', id: 'users' },
        {
            diagram: {
                databaseType,
                tables: [table],
                relationships: [],
                dependencies: [],
            },
        }
    );
    fireEvent.click(
        screen.getAllByRole('button', { name: 'Column attributes' })[1]
    );
    return {
        enter: async (label: string, value: string) => {
            fireEvent.change(screen.getByLabelText(label), {
                target: { value },
            });
            await settle(SAVED);
        },
        field: () => app.db.getField('users', table.fields[1].id)!,
    };
};

describe('the details of a column', () => {
    it('replace a size that is part of the type name', async () => {
        const type = { id: 'varchar2', name: 'VARCHAR2(50 CHAR)' };
        const { enter, field } = await setup({ type }, DatabaseType.ORACLE);
        await enter('Default value', "'x'");
        expect(field().default).toBe("'x'");
        expect(field().type).toEqual(type);

        await enter('Max length', '80');
        expect(field()).toMatchObject({
            type: { id: 'varchar2', name: 'VARCHAR2' },
            characterMaximumLength: '80',
        });
    });

    it('leave the rest of the type name alone', async () => {
        const type = { id: 'decimal', name: 'decimal unsigned' };
        const { enter, field } = await setup(
            { type, precision: 8 },
            DatabaseType.MYSQL
        );
        await enter('Precision', '12');
        expect(field().precision).toBe(12);
        expect(field().type).toEqual(type);
    });

    it('offer auto increment for unsigned integers', async () => {
        await setup(
            { type: { id: 'int', name: 'int unsigned' }, nullable: false },
            DatabaseType.MYSQL
        );
        expect(
            screen.getByLabelText('Auto increment').hasAttribute('disabled')
        ).toBe(false);
    });
});
