import React from 'react';
import { useTranslation } from 'react-i18next';
import {
    ChevronDown,
    FileInput,
    FileOutput,
    FilePlus2,
    FolderOpen,
    PanelLeft,
    PanelRight,
} from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/dropdown-menu/dropdown-menu';
import { useDialog } from '@/hooks/use-dialog';
import { useLayout } from '@/hooks/use-layout';
import { DiagramName } from './diagram-name';
import { LanguageNav } from './language-nav';
import { LastSaved } from './last-saved';
import { MainMenu } from './menu/main-menu';
import { MenuEntries } from './menu/menu-entries';
import { useExportEntries } from './menu/use-export-entries';
import { useImportEntries } from './menu/use-import-entries';
import { ThemeNav } from './theme-nav';
import { TopBarButton } from './top-bar-button';
import { TopBarFrame } from './top-bar-frame';

const Divider: React.FC = () => (
    <div className="mx-1 h-5 w-px shrink-0 bg-input" aria-hidden="true" />
);

const ImportEntries: React.FC = () => (
    <MenuEntries entries={useImportEntries()} />
);

const ExportEntries: React.FC = () => (
    <MenuEntries entries={useExportEntries()} />
);

const ImportMenu: React.FC = () => {
    const { t } = useTranslation();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <TopBarButton
                    icon={FileInput}
                    label={t('menu.actions.import')}
                    withText
                />
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                sideOffset={8}
                className="min-w-52"
            >
                <ImportEntries />
            </DropdownMenuContent>
        </DropdownMenu>
    );
};

const ExportMenu: React.FC = () => {
    const { t } = useTranslation();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <TopBarButton
                    icon={FileOutput}
                    label={t('top_bar.export')}
                    withText
                    primary
                >
                    <ChevronDown className="size-3.5! opacity-70 max-xl:hidden" />
                </TopBarButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                sideOffset={8}
                collisionPadding={8}
                className="max-h-(--radix-dropdown-menu-content-available-height) min-w-52 overflow-y-auto"
            >
                <ExportEntries />
            </DropdownMenuContent>
        </DropdownMenu>
    );
};

export const TopBar: React.FC = () => {
    const { t } = useTranslation();
    const { openCreateDiagramDialog, openOpenDiagramDialog } = useDialog();
    const { isExplorerOpen, toggleExplorer, isInspectorOpen, toggleInspector } =
        useLayout();

    return (
        <TopBarFrame>
            <MainMenu />
            <Divider />
            <DiagramName />
            <LastSaved />
            <div className="ml-auto flex shrink-0 items-center gap-1">
                <div className="flex items-center gap-1 max-md:hidden">
                    <TopBarButton
                        icon={FilePlus2}
                        label={t('top_bar.new_diagram')}
                        withText
                        onClick={() => openCreateDiagramDialog()}
                    />
                    <TopBarButton
                        icon={FolderOpen}
                        label={t('top_bar.browse')}
                        withText
                        onClick={() => openOpenDiagramDialog()}
                    />
                    <ImportMenu />
                </div>
                <ExportMenu />
                <div className="flex items-center gap-1 max-md:hidden">
                    <Divider />
                    <ThemeNav />
                    <LanguageNav />
                    <Divider />
                    <TopBarButton
                        icon={PanelLeft}
                        label={
                            isExplorerOpen
                                ? t('top_bar.hide_explorer')
                                : t('top_bar.show_explorer')
                        }
                        aria-pressed={isExplorerOpen}
                        onClick={toggleExplorer}
                    />
                    <TopBarButton
                        icon={PanelRight}
                        label={
                            isInspectorOpen
                                ? t('top_bar.hide_inspector')
                                : t('top_bar.show_inspector')
                        }
                        aria-pressed={isInspectorOpen}
                        onClick={toggleInspector}
                    />
                </div>
            </div>
        </TopBarFrame>
    );
};
