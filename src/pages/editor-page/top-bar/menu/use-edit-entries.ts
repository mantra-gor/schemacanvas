import { useTranslation } from 'react-i18next';
import {
    BoxSelect,
    Clipboard,
    Copy,
    CopyPlus,
    Eraser,
    Redo2,
    Scissors,
    Trash2,
    Undo2,
} from 'lucide-react';
import { useDiagram } from '@/hooks/use-diagram';
import { useHistory } from '@/hooks/use-history';
import { useCanvasClipboard } from '@/hooks/use-canvas-clipboard';
import { useAlert } from '@/context/alert-context/alert-context';
import { KeyboardShortcutAction } from '@/context/keyboard-shortcuts-context/keyboard-shortcuts';
import type { MenuEntry } from './menu-entries';

export const useEditEntries = (): MenuEntry[] => {
    const { clearDiagramData, readonly } = useDiagram();
    const { redo, undo, hasRedo, hasUndo } = useHistory();
    const {
        hasSelection,
        copySelection,
        cutSelection,
        paste,
        duplicateSelection,
        deleteSelection,
        selectAll,
    } = useCanvasClipboard();
    const { showAlert } = useAlert();
    const { t } = useTranslation();

    return [
        {
            type: 'action',
            label: t('menu.edit.undo'),
            icon: Undo2,
            onSelect: undo,
            disabled: !hasUndo || readonly,
            shortcut: KeyboardShortcutAction.UNDO,
        },
        {
            type: 'action',
            label: t('menu.edit.redo'),
            icon: Redo2,
            onSelect: redo,
            disabled: !hasRedo || readonly,
            shortcut: KeyboardShortcutAction.REDO,
        },
        { type: 'separator' },
        {
            type: 'action',
            label: t('menu.edit.cut'),
            icon: Scissors,
            onSelect: cutSelection,
            disabled: !hasSelection || readonly,
            shortcut: KeyboardShortcutAction.CUT,
        },
        {
            type: 'action',
            label: t('menu.edit.copy'),
            icon: Copy,
            onSelect: copySelection,
            disabled: !hasSelection,
            shortcut: KeyboardShortcutAction.COPY,
        },
        {
            type: 'action',
            label: t('menu.edit.paste'),
            icon: Clipboard,
            onSelect: paste,
            disabled: readonly,
            shortcut: KeyboardShortcutAction.PASTE,
        },
        {
            type: 'action',
            label: t('menu.edit.duplicate'),
            icon: CopyPlus,
            onSelect: duplicateSelection,
            disabled: !hasSelection || readonly,
            shortcut: KeyboardShortcutAction.DUPLICATE,
        },
        {
            type: 'action',
            label: t('menu.edit.select_all'),
            icon: BoxSelect,
            onSelect: selectAll,
            shortcut: KeyboardShortcutAction.SELECT_ALL,
        },
        {
            type: 'action',
            label: t('menu.edit.delete_selected'),
            icon: Trash2,
            onSelect: deleteSelection,
            disabled: !hasSelection || readonly,
            shortcut: KeyboardShortcutAction.DELETE,
        },
        { type: 'separator' },
        {
            type: 'action',
            label: t('menu.edit.clear'),
            icon: Eraser,
            destructive: true,
            disabled: readonly,
            onSelect: () =>
                showAlert({
                    title: t('clear_diagram_alert.title'),
                    description: t('clear_diagram_alert.description'),
                    actionLabel: t('clear_diagram_alert.clear'),
                    closeLabel: t('clear_diagram_alert.cancel'),
                    destructive: true,
                    onAction: clearDiagramData,
                }),
        },
    ];
};
