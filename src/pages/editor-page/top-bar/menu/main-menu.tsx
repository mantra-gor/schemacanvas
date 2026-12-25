import React from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
    ChevronDown,
    CopyPlus,
    Eye,
    FileInput,
    FileOutput,
    FilePlus2,
    FolderOpen,
    Info,
    Keyboard,
    Languages,
    LifeBuoy,
    PenLine,
    Save,
    SquarePen,
    Trash2,
} from 'lucide-react';
import { AppLogo } from '@/components/app-logo/app-logo';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/dropdown-menu/dropdown-menu';
import { focusRing } from '@/components/styles';
import { useAlert } from '@/context/alert-context/alert-context';
import { KeyboardShortcutAction } from '@/context/keyboard-shortcuts-context/keyboard-shortcuts';
import { useDiagram } from '@/hooks/use-diagram';
import { useDialog } from '@/hooks/use-dialog';
import { useLayout } from '@/hooks/use-layout';
import { APP_NAME } from '@/lib/app-info';
import { cn } from '@/lib/utils';
import { MenuEntries } from './menu-entries';
import type { MenuEntry } from './menu-entries';
import { useDuplicateDiagram } from './use-duplicate-diagram';
import { useEditEntries } from './use-edit-entries';
import { useExportEntries } from './use-export-entries';
import { useImportEntries } from './use-import-entries';
import { useLanguageEntries } from './use-language-entries';
import { useViewEntries } from './use-view-entries';

const MainMenuEntries: React.FC = () => {
    const { deleteDiagram, updateDiagramUpdatedAt, readonly } = useDiagram();
    const {
        openCreateDiagramDialog,
        openOpenDiagramDialog,
        openKeyboardShortcutsDialog,
        openAboutDialog,
    } = useDialog();
    const { setIsEditingDiagramName } = useLayout();
    const { showAlert } = useAlert();
    const { t } = useTranslation();
    const navigate = useNavigate();
    const duplicateDiagram = useDuplicateDiagram();
    const importEntries = useImportEntries();
    const exportEntries = useExportEntries();
    const editEntries = useEditEntries();
    const viewEntries = useViewEntries();
    const languageEntries = useLanguageEntries();

    const deleteAndLeave = async () => {
        await deleteDiagram();
        navigate('/');
    };

    const entries: MenuEntry[] = [
        {
            type: 'action',
            label: t('menu.actions.new'),
            icon: FilePlus2,
            onSelect: () => openCreateDiagramDialog(),
        },
        {
            type: 'action',
            label: t('menu.actions.browse'),
            icon: FolderOpen,
            onSelect: () => openOpenDiagramDialog(),
            shortcut: KeyboardShortcutAction.OPEN_DIAGRAM,
        },
        {
            type: 'action',
            label: t('menu.actions.save'),
            icon: Save,
            onSelect: updateDiagramUpdatedAt,
            shortcut: KeyboardShortcutAction.SAVE_DIAGRAM,
        },
        {
            type: 'action',
            label: t('menu.actions.duplicate_diagram'),
            icon: CopyPlus,
            onSelect: duplicateDiagram,
        },
        {
            type: 'action',
            label: t('menu.actions.rename_diagram'),
            icon: PenLine,
            onSelect: () => setIsEditingDiagramName(true),
            disabled: readonly,
        },
        { type: 'separator' },
        {
            type: 'sub',
            label: t('menu.actions.import'),
            icon: FileInput,
            entries: importEntries,
        },
        {
            type: 'sub',
            label: t('top_bar.export'),
            icon: FileOutput,
            entries: exportEntries,
        },
        { type: 'separator' },
        {
            type: 'sub',
            label: t('menu.edit.edit'),
            icon: SquarePen,
            entries: editEntries,
        },
        {
            type: 'sub',
            label: t('menu.view.view'),
            icon: Eye,
            entries: viewEntries,
        },
        {
            type: 'sub',
            label: t('language_select.change_language'),
            icon: Languages,
            entries: languageEntries,
        },
        {
            type: 'sub',
            label: t('menu.help.help'),
            icon: LifeBuoy,
            entries: [
                {
                    type: 'action',
                    label: t('menu.help.keyboard_shortcuts'),
                    icon: Keyboard,
                    onSelect: openKeyboardShortcutsDialog,
                    shortcut: KeyboardShortcutAction.SHOW_SHORTCUTS,
                },
                {
                    type: 'action',
                    label: t('menu.help.about', { appName: APP_NAME }),
                    icon: Info,
                    onSelect: openAboutDialog,
                },
            ],
        },
        { type: 'separator' },
        {
            type: 'action',
            label: t('menu.actions.delete_diagram'),
            icon: Trash2,
            destructive: true,
            onSelect: () =>
                showAlert({
                    title: t('delete_diagram_alert.title'),
                    description: t('delete_diagram_alert.description'),
                    actionLabel: t('delete_diagram_alert.delete'),
                    closeLabel: t('delete_diagram_alert.cancel'),
                    destructive: true,
                    onAction: deleteAndLeave,
                }),
        },
    ];

    return <MenuEntries entries={entries} />;
};

/** Everything the app can do. The logo opens it. */
export const MainMenu: React.FC = () => {
    const { t } = useTranslation();
    const { isEditingDiagramName } = useLayout();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                aria-label={t('top_bar.main_menu')}
                className={cn(
                    'group flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-1.5 transition-colors hover:bg-accent data-[state=open]:bg-accent max-md:h-10',
                    focusRing
                )}
            >
                <AppLogo className="max-lg:hidden" />
                <AppLogo className="lg:hidden" iconOnly />
                <ChevronDown className="size-3.5 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="start"
                sideOffset={8}
                collisionPadding={8}
                className="max-h-(--radix-dropdown-menu-content-available-height) w-64 overflow-y-auto"
                onCloseAutoFocus={(event) => {
                    // The name field has the focus, and closes when it loses it
                    if (isEditingDiagramName) {
                        event.preventDefault();
                    }
                }}
            >
                <MainMenuEntries />
            </DropdownMenuContent>
        </DropdownMenu>
    );
};
