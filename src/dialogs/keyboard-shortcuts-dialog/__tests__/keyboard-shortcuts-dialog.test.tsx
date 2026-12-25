import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { KeyboardShortcutsDialog } from '../keyboard-shortcuts-dialog';

vi.mock('@/context/keyboard-shortcuts-context/keyboard-shortcuts', () => ({
    keyboardShortcutsForOS: {
        undo: { action: 'undo', keyCombinationLabel: 'Ctrl+Z' },
        // An action added to the table before it has a translation
        frobnicate_all: {
            action: 'frobnicate_all',
            keyCombinationLabel: 'Ctrl+J',
        },
    },
}));

describe('KeyboardShortcutsDialog', () => {
    it('lists every action, with a readable name when untranslated', () => {
        render(<KeyboardShortcutsDialog dialog={{ open: true }} />);

        expect(screen.getByText('Undo')).toBeTruthy();
        expect(screen.getByText('Ctrl+Z')).toBeTruthy();
        expect(screen.getByText('Frobnicate all')).toBeTruthy();
        expect(screen.getByText('Ctrl+J')).toBeTruthy();
    });
});
