import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { SelectBox, type SelectBoxProps } from '../select-box';

const options = [
    { value: 'int', label: 'int' },
    { value: 'bigint', label: 'bigint' },
    {
        value: 'varchar',
        label: 'varchar',
        regex: '^varchar\\(\\d+\\)$',
        extractRegex: /\((\d+)\)/,
    },
];

const setup = (props: Partial<SelectBoxProps> = {}) => {
    const onChange = vi.fn();
    render(<SelectBox options={options} onChange={onChange} {...props} />);
    const open = () => {
        fireEvent.click(screen.getByRole('combobox', { hidden: true }));
        return screen.getByPlaceholderText('Search...');
    };
    const type = (search: string) =>
        fireEvent.change(open(), { target: { value: search } });
    const shown = () =>
        screen.queryAllByRole('option').map((option) => option.textContent);
    return { onChange, type, shown };
};

describe('SelectBox', () => {
    it('shows the label of the value, or the given one', () => {
        const { unmount } = render(<SelectBox options={options} value="int" />);
        const combobox = () => screen.getByRole('combobox');
        expect(within(combobox()).getByText('int')).toBeTruthy();
        unmount();

        render(
            <SelectBox
                options={options}
                value="int"
                valueLabel="int unsigned"
            />
        );
        expect(within(combobox()).getByText('int unsigned')).toBeTruthy();
    });

    describe('an option for what was typed', () => {
        const createOption = (search: string) =>
            search.startsWith('int')
                ? { value: search, label: search.toUpperCase() }
                : undefined;

        it('comes first when nothing in the list is the same', () => {
            const { onChange, type, shown } = setup({ createOption });
            type('int u');
            expect(shown()).toEqual(['INT U']);

            fireEvent.click(screen.getByRole('option'));
            expect(onChange).toHaveBeenCalledWith('int u', undefined);
        });

        it('is left out when the list has it or it cannot be used', () => {
            const { type, shown } = setup({ createOption });
            type('INT');
            expect(shown()).toEqual(['int', 'bigint']);
        });

        it('is left out when an option of the list accepts the text', () => {
            const { onChange, type, shown } = setup({
                createOption: (search) => ({ value: search, label: search }),
            });
            type('varchar(80)');
            expect(shown()).toEqual(['varchar(80)']);

            fireEvent.click(screen.getByRole('option'));
            expect(onChange).toHaveBeenCalledWith('varchar', ['(80)', '80']);
        });

        it('is not offered for other text', () => {
            const { type, shown } = setup({ createOption });
            type('nothing');
            expect(shown()).toEqual([]);
            expect(screen.getByText('No results found.')).toBeTruthy();
        });
    });
});
