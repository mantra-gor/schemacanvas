import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useLayout } from '@/hooks/use-layout';
import { LayoutProvider } from '../layout-provider';

const width = vi.hoisted(() => ({ value: 1600 }));

vi.mock('@/hooks/use-breakpoint', () => ({
    useBreakpoint: (name: string) => ({
        isMd: width.value >= 768,
        isXl: width.value >= 1280,
        name,
    }),
}));

const open = (windowWidth: number) => {
    width.value = windowWidth;
    return renderHook(useLayout, { wrapper: LayoutProvider }).result;
};

const table = { kind: 'table', id: 'orders' } as const;
const type = { kind: 'customType', id: 'order_status' } as const;

describe('LayoutProvider', () => {
    beforeEach(() => {
        width.value = 1600;
        localStorage.clear();
    });

    it.each([
        [1600, true, true],
        [1100, true, false],
        [390, false, false],
    ])(
        'starts at %i px with the panels that fit',
        (windowWidth, explorer, inspector) => {
            const layout = open(windowWidth);
            expect(layout.current.isExplorerOpen).toBe(explorer);
            expect(layout.current.isInspectorOpen).toBe(inspector);
        }
    );

    it('remembers which panels were open, except on phones', () => {
        const layout = open(1600);
        act(() => layout.current.hideExplorer());
        act(() => layout.current.hideInspector());
        const again = open(1600).current;
        expect(again.isExplorerOpen).toBe(false);
        expect(again.isInspectorOpen).toBe(false);

        act(() => layout.current.showExplorer());
        const phone = open(390);
        expect(phone.current.isExplorerOpen).toBe(false);
        act(() => phone.current.showExplorer());
        act(() => phone.current.hideExplorer());
        expect(open(1600).current.isExplorerOpen).toBe(true);
    });

    it('opens the inspector for an object, but not for a selection', () => {
        const layout = open(1100);

        act(() => layout.current.followSelection(table));
        expect(layout.current.inspected).toEqual(table);
        expect(layout.current.isInspectorOpen).toBe(false);

        act(() => layout.current.inspect(table));
        expect(layout.current.isInspectorOpen).toBe(true);
    });

    it('empties the inspector when the selection ends', () => {
        const layout = open(1600);
        act(() => layout.current.followSelection(table));
        act(() => layout.current.followSelection(undefined));
        expect(layout.current.inspected).toBeUndefined();
    });

    it('keeps what was chosen in the explorer when the selection ends', () => {
        const layout = open(1600);
        act(() => layout.current.followSelection(table));
        act(() => layout.current.inspect(type));
        act(() => layout.current.followSelection(undefined));
        expect(layout.current.inspected).toEqual(type);
    });

    it('shows one panel at a time on a phone', () => {
        const layout = open(390);
        act(() => layout.current.showExplorer('code'));
        expect(layout.current.explorerTab).toBe('code');

        act(() => layout.current.inspect(table));
        expect(layout.current.isInspectorOpen).toBe(true);
        expect(layout.current.isExplorerOpen).toBe(false);

        act(() => layout.current.uncoverCanvas());
        expect(layout.current.isInspectorOpen).toBe(false);
    });

    it('opens the list of objects for a search', () => {
        const layout = open(1600);
        act(() => layout.current.showExplorer('code'));
        act(() => layout.current.hideExplorer());
        act(() => layout.current.searchObjects());
        expect(layout.current.isExplorerOpen).toBe(true);
        expect(layout.current.explorerTab).toBe('objects');
        expect(layout.current.searchRequests).toBe(1);
    });
});
