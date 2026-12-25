import React from 'react';
import { useTranslation } from 'react-i18next';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogInternalContent,
    DialogTitle,
} from '@/components/dialog/dialog';
import { keyboardShortcutsForOS } from '@/context/keyboard-shortcuts-context/keyboard-shortcuts';
import { useDialog } from '@/hooks/use-dialog';
import type { BaseDialogProps } from '../common/base-dialog-props';

export interface KeyboardShortcutsDialogProps extends BaseDialogProps {}

const humanize = (action: string): string => {
    const words = action.replace(/_/g, ' ');
    return words.charAt(0).toUpperCase() + words.slice(1);
};

export const KeyboardShortcutsDialog: React.FC<
    KeyboardShortcutsDialogProps
> = ({ dialog }) => {
    const { t } = useTranslation();
    const { closeKeyboardShortcutsDialog } = useDialog();

    return (
        <Dialog
            {...dialog}
            onOpenChange={(open) => {
                if (!open) {
                    closeKeyboardShortcutsDialog();
                }
            }}
        >
            <DialogContent className="max-h-[85vh] max-w-md" showClose>
                <DialogHeader>
                    <DialogTitle>
                        {t('keyboard_shortcuts_dialog.title')}
                    </DialogTitle>
                    <DialogDescription>
                        {t('keyboard_shortcuts_dialog.description')}
                    </DialogDescription>
                </DialogHeader>
                <DialogInternalContent className="max-h-[60vh]">
                    <dl className="divide-y text-sm">
                        {Object.values(keyboardShortcutsForOS).map(
                            ({ action, keyCombinationLabel }) => (
                                <div
                                    key={action}
                                    className="flex items-center justify-between gap-4 py-2 pr-3"
                                >
                                    <dt>
                                        {t(
                                            `keyboard_shortcuts_dialog.actions.${action}`,
                                            { defaultValue: humanize(action) }
                                        )}
                                    </dt>
                                    <dd className="shrink-0">
                                        <kbd className="rounded border bg-muted px-1.5 py-0.5 font-sans text-xs text-muted-foreground">
                                            {keyCombinationLabel}
                                        </kbd>
                                    </dd>
                                </div>
                            )
                        )}
                    </dl>
                </DialogInternalContent>
            </DialogContent>
        </Dialog>
    );
};
