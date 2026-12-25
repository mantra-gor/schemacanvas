import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { createSampleDiagram } from '@/context/diagram-context/__tests__/sample-diagram';
import { TooltipProvider } from '@/components/tooltip/tooltip';
import type { SaveStatusResult } from '@/hooks/use-save-status';
import { LastSaved } from '../last-saved';

const mocks = vi.hoisted(() => ({ status: {} as unknown }));
const diagram = createSampleDiagram();

vi.mock('@/hooks/use-diagram', () => ({
    useDiagram: () => ({ currentDiagram: diagram }),
}));
vi.mock('@/hooks/use-save-status', () => ({
    useSaveStatus: () => mocks.status,
}));

const show = (status: SaveStatusResult) => {
    mocks.status = status;
    render(
        <TooltipProvider>
            <LastSaved />
        </TooltipProvider>
    );
    return screen.getByRole('status').textContent;
};

describe('LastSaved', () => {
    it.each([
        ['saved', 'Saved'],
        ['saving', 'Saving...'],
        ['error', 'Not saved'],
    ] as const)('shows the %s state', (status, text) => {
        expect(
            show({ status, lastSavedAt: new Date(), errorMessage: null })
        ).toContain(text);
    });
});
