import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { createSampleDiagram } from '@/context/diagram-context/__tests__/sample-diagram';
import { useDuplicateDiagram } from '../use-duplicate-diagram';

const mocks = vi.hoisted(() => ({
    calls: [] as string[],
    duplicateDiagram: vi.fn(),
    updateConfig: vi.fn(),
    navigate: vi.fn(),
    toast: vi.fn(),
}));

const diagram = { ...createSampleDiagram(), name: 'Shop' };

vi.mock('react-router-dom', () => ({ useNavigate: () => mocks.navigate }));
vi.mock('@/components/toast/use-toast', () => ({
    useToast: () => ({ toast: mocks.toast }),
}));
vi.mock('@/hooks/use-config', () => ({
    useConfig: () => ({ updateConfig: mocks.updateConfig }),
}));
vi.mock('@/hooks/use-diagram', () => ({
    useDiagram: () => ({ currentDiagram: diagram }),
}));
vi.mock('@/hooks/use-storage', () => ({
    useStorage: () => ({
        flushDiagramChanges: async () => {
            mocks.calls.push('flush');
        },
        duplicateDiagram: mocks.duplicateDiagram,
    }),
}));

describe('useDuplicateDiagram', () => {
    beforeEach(() => {
        mocks.calls.length = 0;
        vi.clearAllMocks();
    });

    const run = () => {
        const { result } = renderHook(() => useDuplicateDiagram(), {
            wrapper: React.Fragment,
        });
        return act(() => result.current());
    };

    it('saves pending edits, copies in storage, then opens the copy', async () => {
        mocks.duplicateDiagram.mockImplementation(async () => {
            mocks.calls.push('duplicate');
            return 'copy-id';
        });

        await run();

        expect(mocks.calls).toEqual(['flush', 'duplicate']);
        expect(mocks.duplicateDiagram).toHaveBeenCalledWith(
            diagram.id,
            'Shop (Copy)'
        );
        expect(mocks.navigate).toHaveBeenCalledWith('/diagrams/copy-id');
    });

    it('stays on the diagram and reports a failure', async () => {
        mocks.duplicateDiagram.mockRejectedValue(new Error('full'));

        await run();

        expect(mocks.navigate).not.toHaveBeenCalled();
        expect(mocks.toast).toHaveBeenCalledWith(
            expect.objectContaining({ variant: 'destructive' })
        );
    });
});
