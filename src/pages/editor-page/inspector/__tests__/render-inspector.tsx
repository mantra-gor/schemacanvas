import React from 'react';
import { act, render } from '@testing-library/react';
import { ReactFlowProvider } from '@xyflow/react';
import '@/i18n/i18n';
import { TooltipProvider } from '@/components/tooltip/tooltip';
import { createSampleDiagram } from '@/context/diagram-context/__tests__/sample-diagram';
import type { DiagramContext } from '@/context/diagram-context/diagram-context';
import { DiagramProvider } from '@/context/diagram-context/diagram-provider';
import { DiffProvider } from '@/context/diff-context/diff-provider';
import { HistoryProvider } from '@/context/history-context/history-provider';
import { RedoUndoStackProvider } from '@/context/history-context/redo-undo-stack-provider';
import type {
    InspectedObject,
    LayoutContext,
} from '@/context/layout-context/layout-context';
import { LayoutProvider } from '@/context/layout-context/layout-provider';
import { createMemoryStorage } from '@/context/storage-context/__tests__/memory-storage';
import { storageContext } from '@/context/storage-context/storage-context';
import { useDiagram } from '@/hooks/use-diagram';
import { useHistory } from '@/hooks/use-history';
import { useLayout } from '@/hooks/use-layout';
import type { Diagram } from '@/lib/domain/diagram';
import { Inspector } from '../inspector';

/** The inspector with a diagram that it changes, as in the app. */
export const renderInspector = async (
    inspected?: InspectedObject,
    {
        diagram,
        readonly,
    }: { diagram?: Partial<Diagram>; readonly?: boolean } = {}
) => {
    const { storage } = createMemoryStorage([createSampleDiagram(diagram)]);
    const app = {} as {
        db: DiagramContext;
        history: ReturnType<typeof useHistory>;
        layout: LayoutContext;
    };
    const Probe: React.FC = () => {
        app.db = useDiagram();
        app.history = useHistory();
        app.layout = useLayout();
        return null;
    };

    render(
        <storageContext.Provider value={storage}>
            <RedoUndoStackProvider>
                <DiffProvider>
                    <DiagramProvider readonly={readonly}>
                        <HistoryProvider>
                            <LayoutProvider>
                                <ReactFlowProvider>
                                    <TooltipProvider>
                                        <Probe />
                                        <Inspector />
                                    </TooltipProvider>
                                </ReactFlowProvider>
                            </LayoutProvider>
                        </HistoryProvider>
                    </DiagramProvider>
                </DiffProvider>
            </RedoUndoStackProvider>
        </storageContext.Provider>
    );
    await act(async () => {
        await app.db.loadDiagram('diagram');
    });

    const inspect = (object: InspectedObject) =>
        act(async () => app.layout.inspect(object));
    if (inspected) await inspect(inspected);

    return {
        app,
        inspect,
        undo: () => act(async () => app.history.undo()),
        /** Lets what was typed or clicked arrive in the diagram. */
        settle: (delay = 0) =>
            act(async () => {
                await new Promise((resolve) => setTimeout(resolve, delay));
            }),
    };
};
