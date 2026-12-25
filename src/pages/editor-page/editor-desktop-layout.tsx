import React from 'react';
import { useTranslation } from 'react-i18next';
import { Panel } from '@/components/panel/panel';
import { ResizableSide } from '@/components/panel/resizable-side';
import { useLayout } from '@/hooks/use-layout';
import type { Diagram } from '@/lib/domain/diagram';
import { Canvas } from './canvas/canvas';
import { Explorer } from './explorer/explorer';
import { Inspector } from './inspector/inspector';
import { TopBar } from './top-bar/top-bar';

export interface EditorDesktopLayoutProps {
    initialDiagram?: Diagram;
}

/** Cards on a desk: the explorer, the canvas and the inspector. */
export const EditorDesktopLayout: React.FC<EditorDesktopLayoutProps> = ({
    initialDiagram,
}) => {
    const { t } = useTranslation();
    const { isExplorerOpen, isInspectorOpen } = useLayout();

    return (
        <div className="flex h-screen w-screen flex-col gap-2 bg-desk p-2">
            <TopBar />
            <div className="flex min-h-0 flex-1 gap-2">
                {isExplorerOpen ? (
                    <ResizableSide
                        side="left"
                        storageKey="explorer_width"
                        defaultWidth={288}
                        minWidth={232}
                        maxWidth={640}
                        resizeLabel={t('explorer.resize')}
                    >
                        <Panel aria-label={t('explorer.title')}>
                            <Explorer />
                        </Panel>
                    </ResizableSide>
                ) : null}
                <main className="min-w-0 flex-1">
                    <Panel className="relative bg-canvas">
                        <Canvas initialTables={initialDiagram?.tables ?? []} />
                    </Panel>
                </main>
                {isInspectorOpen ? (
                    <ResizableSide
                        side="right"
                        storageKey="inspector_width"
                        defaultWidth={336}
                        minWidth={296}
                        maxWidth={560}
                        resizeLabel={t('inspector.resize')}
                    >
                        <Panel aria-label={t('inspector.title')}>
                            <Inspector />
                        </Panel>
                    </ResizableSide>
                ) : null}
            </div>
        </div>
    );
};

export default EditorDesktopLayout;
