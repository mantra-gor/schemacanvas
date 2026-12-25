import React, { useCallback, useMemo, useRef, useState } from 'react';
import type {
    ExplorerTab,
    InspectedObject,
    LayoutContext,
} from './layout-context';
import { layoutContext } from './layout-context';
import {
    readLocalConfig,
    writeLocalConfig,
} from '../local-config-context/local-config-storage';
import { useBreakpoint } from '@/hooks/use-breakpoint';

/** Phones start with the canvas; other windows with the panels left open. */
const usePanel = (storageKey: string, isDesktop: boolean, fits: boolean) => {
    const [isOpen, setIsOpen] = useState(
        () =>
            isDesktop &&
            readLocalConfig(
                storageKey,
                ['open', 'closed'],
                fits ? 'open' : 'closed'
            ) === 'open'
    );
    const change = useCallback(
        (open: boolean) => {
            setIsOpen(open);
            if (isDesktop) {
                writeLocalConfig(storageKey, open ? 'open' : 'closed');
            }
        },
        [storageKey, isDesktop]
    );
    return [isOpen, change] as const;
};

const isSameObject = (a?: InspectedObject, b?: InspectedObject) =>
    a?.kind === b?.kind && a?.id === b?.id;

export const LayoutProvider: React.FC<React.PropsWithChildren> = ({
    children,
}) => {
    const { isMd: isDesktop } = useBreakpoint('md');
    const { isXl: isWide } = useBreakpoint('xl');
    const [isExplorerOpen, setIsExplorerOpen] = usePanel(
        'explorer_panel',
        isDesktop,
        true
    );
    const [explorerTab, setExplorerTab] = useState<ExplorerTab>('objects');
    const [isInspectorOpen, setIsInspectorOpen] = usePanel(
        'inspector_panel',
        isDesktop,
        isWide
    );
    const [inspected, setInspected] = useState<InspectedObject>();
    const [isEditingDiagramName, setIsEditingDiagramName] = useState(false);

    // On a phone each panel covers the canvas, so only one can be open.
    const showExplorer = useCallback(
        (tab?: ExplorerTab) => {
            if (tab) setExplorerTab(tab);
            setIsExplorerOpen(true);
            if (!isDesktop) setIsInspectorOpen(false);
        },
        [isDesktop, setIsExplorerOpen, setIsInspectorOpen]
    );
    const [searchRequests, setSearchRequests] = useState(0);
    const searchObjects = useCallback(() => {
        showExplorer('objects');
        setSearchRequests((requests) => requests + 1);
    }, [showExplorer]);
    const hideExplorer = useCallback(
        () => setIsExplorerOpen(false),
        [setIsExplorerOpen]
    );

    const showInspector = useCallback(() => {
        setIsInspectorOpen(true);
        if (!isDesktop) setIsExplorerOpen(false);
    }, [isDesktop, setIsExplorerOpen, setIsInspectorOpen]);
    const hideInspector = useCallback(
        () => setIsInspectorOpen(false),
        [setIsInspectorOpen]
    );

    const followedRef = useRef<InspectedObject>();
    const followSelection = useCallback(
        (object: InspectedObject | undefined) => {
            const followed = followedRef.current;
            followedRef.current = object;
            setInspected((current) => {
                // Nothing is selected any more: only what came from the
                // canvas leaves the inspector, not what was chosen elsewhere.
                if (!object && !isSameObject(current, followed)) return current;
                return isSameObject(current, object) ? current : object;
            });
        },
        []
    );
    const inspect = useCallback(
        (object: InspectedObject) => {
            setInspected((current) =>
                isSameObject(current, object) ? current : object
            );
            showInspector();
        },
        [showInspector]
    );

    const uncoverCanvas = useCallback(() => {
        if (isDesktop) return;
        setIsExplorerOpen(false);
        setIsInspectorOpen(false);
    }, [isDesktop, setIsExplorerOpen, setIsInspectorOpen]);

    const value = useMemo<LayoutContext>(
        () => ({
            isExplorerOpen,
            explorerTab,
            showExplorer,
            hideExplorer,
            toggleExplorer: isExplorerOpen
                ? hideExplorer
                : () => showExplorer(),
            searchObjects,
            searchRequests,
            isInspectorOpen,
            inspected,
            inspect,
            followSelection,
            showInspector,
            hideInspector,
            toggleInspector: isInspectorOpen ? hideInspector : showInspector,
            uncoverCanvas,
            isEditingDiagramName,
            setIsEditingDiagramName,
        }),
        [
            isExplorerOpen,
            explorerTab,
            showExplorer,
            hideExplorer,
            searchObjects,
            searchRequests,
            isInspectorOpen,
            inspected,
            inspect,
            followSelection,
            showInspector,
            hideInspector,
            uncoverCanvas,
            isEditingDiagramName,
        ]
    );

    return (
        <layoutContext.Provider value={value}>
            {children}
        </layoutContext.Provider>
    );
};
