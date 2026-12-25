import React from 'react';
import { useTranslation } from 'react-i18next';
import { CodeXml, ListTree, Plus, SlidersHorizontal } from 'lucide-react';
import { objectIcons } from '@/components/object-chip/object-icons';
import {
    Drawer,
    DrawerContent,
    DrawerDescription,
    DrawerTitle,
} from '@/components/drawer/drawer';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/dropdown-menu/dropdown-menu';
import { focusRing } from '@/components/styles';
import { useAddObjects } from '@/hooks/use-add-objects';
import { useDiagram } from '@/hooks/use-diagram';
import { useLayout } from '@/hooks/use-layout';
import type { Diagram } from '@/lib/domain/diagram';
import { cn } from '@/lib/utils';
import { Canvas } from './canvas/canvas';
import { Explorer } from './explorer/explorer';
import { Inspector } from './inspector/inspector';
import { MenuEntries } from './top-bar/menu/menu-entries';
import { TopBar } from './top-bar/top-bar';

const navButton = cn(
    'flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-2xs font-medium text-foreground/75 disabled:opacity-40 [&_svg]:size-5',
    focusRing
);

const AddMenu: React.FC = () => {
    const { t } = useTranslation();
    const { readonly } = useDiagram();
    const { addTable, addView, addRelationship, addArea, addNote } =
        useAddObjects();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger className={navButton} disabled={readonly}>
                <Plus className="rounded-md bg-primary text-primary-foreground" />
                {t('add_objects.add')}
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" sideOffset={12}>
                <MenuEntries
                    entries={[
                        {
                            type: 'action',
                            label: t('add_objects.table'),
                            icon: objectIcons.table,
                            onSelect: addTable,
                        },
                        {
                            type: 'action',
                            label: t('add_objects.view'),
                            icon: objectIcons.view,
                            onSelect: addView,
                        },
                        {
                            type: 'action',
                            label: t('add_objects.relationship'),
                            icon: objectIcons.relationship,
                            onSelect: addRelationship,
                        },
                        {
                            type: 'action',
                            label: t('add_objects.area'),
                            icon: objectIcons.area,
                            onSelect: addArea,
                        },
                        {
                            type: 'action',
                            label: t('add_objects.note'),
                            icon: objectIcons.note,
                            onSelect: addNote,
                        },
                    ]}
                />
            </DropdownMenuContent>
        </DropdownMenu>
    );
};

interface SheetProps {
    title: string;
    isOpen: boolean;
    onClose: () => void;
    children: React.ReactNode;
}

const Sheet: React.FC<SheetProps> = ({ title, isOpen, onClose, children }) => (
    <Drawer
        open={isOpen}
        onOpenChange={(open) => (open ? undefined : onClose())}
        shouldScaleBackground={false}
    >
        <DrawerContent className="h-[82dvh]">
            <DrawerTitle className="sr-only">{title}</DrawerTitle>
            <DrawerDescription className="sr-only">{title}</DrawerDescription>
            <div
                className="flex min-h-0 flex-1 flex-col overflow-hidden"
                data-vaul-no-drag
            >
                {children}
            </div>
        </DrawerContent>
    </Drawer>
);

export interface EditorMobileLayoutProps {
    initialDiagram?: Diagram;
}

/** Phones: the canvas fills the screen, the panels slide over it. */
export const EditorMobileLayout: React.FC<EditorMobileLayoutProps> = ({
    initialDiagram,
}) => {
    const { t } = useTranslation();
    const {
        isExplorerOpen,
        showExplorer,
        hideExplorer,
        isInspectorOpen,
        showInspector,
        hideInspector,
    } = useLayout();

    return (
        <div className="flex h-dvh w-dvw flex-col bg-canvas">
            <TopBar />
            <main className="relative min-h-0 flex-1">
                <Canvas initialTables={initialDiagram?.tables ?? []} />
            </main>
            <nav className="shrink-0 bg-topbar pb-[env(safe-area-inset-bottom)]">
                <div className="dark flex gap-1 p-1 text-foreground">
                    <button
                        type="button"
                        className={navButton}
                        onClick={() => showExplorer('objects')}
                    >
                        <ListTree />
                        {t('explorer.objects')}
                    </button>
                    <button
                        type="button"
                        className={navButton}
                        onClick={() => showExplorer('code')}
                    >
                        <CodeXml />
                        {t('explorer.code')}
                    </button>
                    <AddMenu />
                    <button
                        type="button"
                        className={navButton}
                        onClick={showInspector}
                    >
                        <SlidersHorizontal />
                        {t('inspector.title')}
                    </button>
                </div>
            </nav>
            <Sheet
                title={t('explorer.title')}
                isOpen={isExplorerOpen}
                onClose={hideExplorer}
            >
                <Explorer />
            </Sheet>
            <Sheet
                title={t('inspector.title')}
                isOpen={isInspectorOpen}
                onClose={hideInspector}
            >
                <Inspector />
            </Sheet>
        </div>
    );
};

export default EditorMobileLayout;
