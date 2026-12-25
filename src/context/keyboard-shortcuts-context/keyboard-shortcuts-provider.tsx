import React, { useEffect, useRef } from 'react';
import { keyboardShortcutsContext } from './keyboard-shortcuts-context';
import { useHotkeys } from 'react-hotkeys-hook';
import {
    KeyboardShortcutAction,
    keyboardShortcutsForOS,
} from './keyboard-shortcuts';
import { useHistory } from '@/hooks/use-history';
import { useDialog } from '@/hooks/use-dialog';
import { useDiagram } from '@/hooks/use-diagram';
import { useLayout } from '@/hooks/use-layout';
import { useReactFlow } from '@xyflow/react';
import { useCanvas } from '@/hooks/use-canvas';
import { useCanvasClipboard } from '@/hooks/use-canvas-clipboard';
import { useFullscreen } from '@/hooks/use-fullscreen';

/** Typing in these keeps the browser's own keys and clipboard. */
const isTypingTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof Element)) return false;
    if (target.closest('.monaco-editor')) return true;
    if (target instanceof HTMLElement && target.isContentEditable) return true;
    return !!target.closest(
        'input, textarea, select, [contenteditable="true"]'
    );
};

const isDialogOpen = () =>
    !!document.querySelector(
        '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]'
    );

const hasTextSelection = () => {
    const selection = window.getSelection();
    return !!selection && !selection.isCollapsed && selection.toString() !== '';
};

export const KeyboardShortcutsProvider: React.FC<React.PropsWithChildren> = ({
    children,
}) => {
    const { redo, undo } = useHistory();
    const { openOpenDiagramDialog, openKeyboardShortcutsDialog } = useDialog();
    const { updateDiagramUpdatedAt } = useDiagram();
    const { toggleExplorer, searchObjects } = useLayout();
    const { zoomIn, zoomOut } = useReactFlow();
    const { showAll } = useCanvas();
    const clipboard = useCanvasClipboard();
    const { toggleFullscreen, isSupported: fullscreenSupported } =
        useFullscreen();

    const latest = useRef({
        clipboard,
        toggleFullscreen,
        fullscreenSupported,
        zoomIn,
        zoomOut,
        openKeyboardShortcutsDialog,
    });
    useEffect(() => {
        latest.current = {
            clipboard,
            toggleFullscreen,
            fullscreenSupported,
            zoomIn,
            zoomOut,
            openKeyboardShortcutsDialog,
        };
    });

    // Canvas keys. They never fire while typing or while a dialog is open,
    // and copy/cut/paste go through the browser's clipboard events so that
    // copying selected text keeps working.
    useEffect(() => {
        const canvasMayHandle = (event: Event) =>
            !event.defaultPrevented &&
            !isTypingTarget(event.target) &&
            !isTypingTarget(document.activeElement) &&
            !isDialogOpen();

        const onCopy = (event: ClipboardEvent) => {
            if (!canvasMayHandle(event) || hasTextSelection()) return;
            if (!latest.current.clipboard.hasSelection) return;
            latest.current.clipboard.handleCopyEvent(event);
        };
        const onCut = (event: ClipboardEvent) => {
            if (!canvasMayHandle(event) || hasTextSelection()) return;
            if (!latest.current.clipboard.hasSelection) return;
            latest.current.clipboard.handleCutEvent(event);
        };
        const onPaste = (event: ClipboardEvent) => {
            if (!canvasMayHandle(event)) return;
            latest.current.clipboard.handlePasteEvent(event);
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.repeat && event.key !== '+' && event.key !== '-') return;
            if (!canvasMayHandle(event)) return;
            const mod = event.metaKey || event.ctrlKey;
            const { current } = latest;
            const key = event.key.toLowerCase();

            if (mod && !event.shiftKey && !event.altKey && key === 'd') {
                event.preventDefault();
                if (current.clipboard.hasSelection) {
                    void current.clipboard.duplicateSelection();
                }
                return;
            }
            if (mod && !event.shiftKey && !event.altKey && key === 'a') {
                event.preventDefault();
                current.clipboard.selectAll();
                return;
            }
            if (mod || event.altKey) return;

            if (event.key === '?') {
                event.preventDefault();
                current.openKeyboardShortcutsDialog();
            } else if (event.shiftKey && key === 'f') {
                if (current.fullscreenSupported) {
                    event.preventDefault();
                    void current.toggleFullscreen();
                }
            } else if (event.key === '+' || event.key === '=') {
                event.preventDefault();
                current.zoomIn({ duration: 200 });
            } else if (event.key === '-' || event.key === '_') {
                event.preventDefault();
                current.zoomOut({ duration: 200 });
            }
        };

        document.addEventListener('copy', onCopy);
        document.addEventListener('cut', onCut);
        document.addEventListener('paste', onPaste);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('copy', onCopy);
            document.removeEventListener('cut', onCut);
            document.removeEventListener('paste', onPaste);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, []);

    useHotkeys(
        keyboardShortcutsForOS[KeyboardShortcutAction.REDO].keyCombination,
        redo,
        {
            preventDefault: true,
        },
        [redo]
    );
    useHotkeys(
        keyboardShortcutsForOS[KeyboardShortcutAction.UNDO].keyCombination,
        undo,
        {
            preventDefault: true,
        },
        [undo]
    );
    useHotkeys(
        keyboardShortcutsForOS[KeyboardShortcutAction.OPEN_DIAGRAM]
            .keyCombination,
        () => openOpenDiagramDialog(),
        {
            preventDefault: true,
        },
        [openOpenDiagramDialog]
    );
    useHotkeys(
        keyboardShortcutsForOS[KeyboardShortcutAction.SAVE_DIAGRAM]
            .keyCombination,
        updateDiagramUpdatedAt,
        {
            preventDefault: true,
        },
        [updateDiagramUpdatedAt]
    );
    useHotkeys(
        keyboardShortcutsForOS[KeyboardShortcutAction.TOGGLE_SIDE_PANEL]
            .keyCombination,
        () => toggleExplorer(),
        {
            preventDefault: true,
        },
        [toggleExplorer]
    );
    useHotkeys(
        keyboardShortcutsForOS[KeyboardShortcutAction.TOGGLE_FILTER]
            .keyCombination,
        searchObjects,
        {
            preventDefault: true,
            enableOnFormTags: true,
        },
        [searchObjects]
    );
    useHotkeys(
        keyboardShortcutsForOS[KeyboardShortcutAction.SHOW_ALL].keyCombination,
        () => showAll(),
        {
            preventDefault: true,
        },
        [showAll]
    );

    return (
        <keyboardShortcutsContext.Provider value={{}}>
            {children}
        </keyboardShortcutsContext.Provider>
    );
};
