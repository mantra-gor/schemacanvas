import { getOperatingSystem } from '@/lib/utils';

export enum KeyboardShortcutAction {
    REDO = 'redo',
    UNDO = 'undo',
    OPEN_DIAGRAM = 'open_diagram',
    SAVE_DIAGRAM = 'save_diagram',
    TOGGLE_SIDE_PANEL = 'toggle_side_panel',
    SHOW_ALL = 'show_all',
    TOGGLE_THEME = 'toggle_theme',
    TOGGLE_FILTER = 'toggle_filter',
    COPY = 'copy',
    CUT = 'cut',
    PASTE = 'paste',
    DUPLICATE = 'duplicate',
    SELECT_ALL = 'select_all',
    DELETE = 'delete',
    TOGGLE_FULLSCREEN = 'toggle_fullscreen',
    ZOOM_IN = 'zoom_in',
    ZOOM_OUT = 'zoom_out',
    SHOW_SHORTCUTS = 'show_shortcuts',
}

export interface KeyboardShortcut {
    action: KeyboardShortcutAction;
    keyCombinationLabelMac: string;
    keyCombinationLabelWin: string;
    keyCombinationMac: string;
    keyCombinationWin: string;
}

export const keyboardShortcuts: Record<
    KeyboardShortcutAction,
    KeyboardShortcut
> = {
    [KeyboardShortcutAction.REDO]: {
        action: KeyboardShortcutAction.REDO,
        keyCombinationLabelMac: '⇧⌘Z',
        keyCombinationLabelWin: 'Ctrl+Shift+Z / Ctrl+Y',
        keyCombinationMac: 'meta+shift+z',
        // Ctrl+Y is the usual redo on Windows and Linux.
        keyCombinationWin: 'ctrl+shift+z, ctrl+y',
    },
    [KeyboardShortcutAction.UNDO]: {
        action: KeyboardShortcutAction.UNDO,
        keyCombinationLabelMac: '⌘Z',
        keyCombinationLabelWin: 'Ctrl+Z',
        keyCombinationMac: 'meta+z',
        keyCombinationWin: 'ctrl+z',
    },
    [KeyboardShortcutAction.OPEN_DIAGRAM]: {
        action: KeyboardShortcutAction.OPEN_DIAGRAM,
        keyCombinationLabelMac: '⌘O',
        keyCombinationLabelWin: 'Ctrl+O',
        keyCombinationMac: 'meta+o',
        keyCombinationWin: 'ctrl+o',
    },
    [KeyboardShortcutAction.SAVE_DIAGRAM]: {
        action: KeyboardShortcutAction.SAVE_DIAGRAM,
        keyCombinationLabelMac: '⌘S',
        keyCombinationLabelWin: 'Ctrl+S',
        keyCombinationMac: 'meta+s',
        keyCombinationWin: 'ctrl+s',
    },
    [KeyboardShortcutAction.TOGGLE_SIDE_PANEL]: {
        action: KeyboardShortcutAction.TOGGLE_SIDE_PANEL,
        keyCombinationLabelMac: '⌘B',
        keyCombinationLabelWin: 'Ctrl+B',
        keyCombinationMac: 'meta+b',
        keyCombinationWin: 'ctrl+b',
    },
    [KeyboardShortcutAction.SHOW_ALL]: {
        action: KeyboardShortcutAction.SHOW_ALL,
        keyCombinationLabelMac: '⌘0',
        keyCombinationLabelWin: 'Ctrl+0',
        keyCombinationMac: 'meta+0',
        keyCombinationWin: 'ctrl+0',
    },
    [KeyboardShortcutAction.TOGGLE_THEME]: {
        action: KeyboardShortcutAction.TOGGLE_THEME,
        keyCombinationLabelMac: '⌘M',
        keyCombinationLabelWin: 'Ctrl+M',
        keyCombinationMac: 'meta+m',
        keyCombinationWin: 'ctrl+m',
    },
    [KeyboardShortcutAction.TOGGLE_FILTER]: {
        action: KeyboardShortcutAction.TOGGLE_FILTER,
        keyCombinationLabelMac: '⌘F',
        keyCombinationLabelWin: 'Ctrl+F',
        keyCombinationMac: 'meta+f',
        keyCombinationWin: 'ctrl+f',
    },
    // The canvas shortcuts below are handled by the provider's own key and
    // clipboard listeners, which leave text fields and editors alone.
    [KeyboardShortcutAction.COPY]: {
        action: KeyboardShortcutAction.COPY,
        keyCombinationLabelMac: '⌘C',
        keyCombinationLabelWin: 'Ctrl+C',
        keyCombinationMac: 'meta+c',
        keyCombinationWin: 'ctrl+c',
    },
    [KeyboardShortcutAction.CUT]: {
        action: KeyboardShortcutAction.CUT,
        keyCombinationLabelMac: '⌘X',
        keyCombinationLabelWin: 'Ctrl+X',
        keyCombinationMac: 'meta+x',
        keyCombinationWin: 'ctrl+x',
    },
    [KeyboardShortcutAction.PASTE]: {
        action: KeyboardShortcutAction.PASTE,
        keyCombinationLabelMac: '⌘V',
        keyCombinationLabelWin: 'Ctrl+V',
        keyCombinationMac: 'meta+v',
        keyCombinationWin: 'ctrl+v',
    },
    [KeyboardShortcutAction.DUPLICATE]: {
        action: KeyboardShortcutAction.DUPLICATE,
        keyCombinationLabelMac: '⌘D',
        keyCombinationLabelWin: 'Ctrl+D',
        keyCombinationMac: 'meta+d',
        keyCombinationWin: 'ctrl+d',
    },
    [KeyboardShortcutAction.SELECT_ALL]: {
        action: KeyboardShortcutAction.SELECT_ALL,
        keyCombinationLabelMac: '⌘A',
        keyCombinationLabelWin: 'Ctrl+A',
        keyCombinationMac: 'meta+a',
        keyCombinationWin: 'ctrl+a',
    },
    [KeyboardShortcutAction.DELETE]: {
        action: KeyboardShortcutAction.DELETE,
        keyCombinationLabelMac: '⌫',
        keyCombinationLabelWin: 'Delete',
        keyCombinationMac: 'backspace',
        keyCombinationWin: 'delete',
    },
    [KeyboardShortcutAction.TOGGLE_FULLSCREEN]: {
        action: KeyboardShortcutAction.TOGGLE_FULLSCREEN,
        keyCombinationLabelMac: '⇧F',
        keyCombinationLabelWin: 'Shift+F',
        keyCombinationMac: 'shift+f',
        keyCombinationWin: 'shift+f',
    },
    [KeyboardShortcutAction.ZOOM_IN]: {
        action: KeyboardShortcutAction.ZOOM_IN,
        keyCombinationLabelMac: '+',
        keyCombinationLabelWin: '+',
        keyCombinationMac: '+',
        keyCombinationWin: '+',
    },
    [KeyboardShortcutAction.ZOOM_OUT]: {
        action: KeyboardShortcutAction.ZOOM_OUT,
        keyCombinationLabelMac: '-',
        keyCombinationLabelWin: '-',
        keyCombinationMac: '-',
        keyCombinationWin: '-',
    },
    [KeyboardShortcutAction.SHOW_SHORTCUTS]: {
        action: KeyboardShortcutAction.SHOW_SHORTCUTS,
        keyCombinationLabelMac: '?',
        keyCombinationLabelWin: '?',
        keyCombinationMac: '?',
        keyCombinationWin: '?',
    },
};

export interface KeyboardShortcutForOS {
    action: KeyboardShortcutAction;
    keyCombinationLabel: string;
    keyCombination: string;
}

const operatingSystem = getOperatingSystem();

export const keyboardShortcutsForOS: Record<
    KeyboardShortcutAction,
    KeyboardShortcutForOS
> = Object.keys(keyboardShortcuts).reduce(
    (acc, action) => {
        const keyboardShortcut =
            keyboardShortcuts[action as KeyboardShortcutAction];
        const keyCombinationLabel =
            operatingSystem === 'mac'
                ? keyboardShortcut.keyCombinationLabelMac
                : keyboardShortcut.keyCombinationLabelWin;
        const keyCombination =
            operatingSystem === 'mac'
                ? keyboardShortcut.keyCombinationMac
                : keyboardShortcut.keyCombinationWin;

        return {
            ...acc,
            [action]: {
                action: keyboardShortcut.action,
                keyCombinationLabel,
                keyCombination,
            },
        };
    },
    {} as Record<KeyboardShortcutAction, KeyboardShortcutForOS>
);
