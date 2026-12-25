import React, { useMemo } from 'react';
import { useReactFlow, useStore } from '@xyflow/react';
import {
    Map as MapIcon,
    Maximize2,
    Minimize2,
    Minus,
    Plus,
    Redo2,
    Scan,
    TriangleAlert,
    Undo2,
    X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { objectIcons } from '@/components/object-chip/object-icons';
import { Separator } from '@/components/separator/separator';
import { KeyboardShortcutAction } from '@/context/keyboard-shortcuts-context/keyboard-shortcuts';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useCanvas } from '@/hooks/use-canvas';
import { useDiagram } from '@/hooks/use-diagram';
import { useFullscreen } from '@/hooks/use-fullscreen';
import { useHistory } from '@/hooks/use-history';
import { useLocalConfig } from '@/hooks/use-local-config';
import { countRelationships } from '../canvas-layout';
import { ToolButton } from './tool-button';

const ZOOM_DURATION = 200;
const CustomTypeIcon = objectIcons.customType;

// Phones get larger ones: a finger needs 40 px.
const barButton = 'size-10 md:size-7';
const barButtonWithText =
    'h-10 min-w-10 gap-1.5 px-2 text-xs font-medium whitespace-nowrap md:h-7 md:min-w-7';

const BarSeparator: React.FC = () => (
    <Separator orientation="vertical" className="mx-1 hidden h-4 md:block" />
);

/** Apart from the rest: only this has to follow the zoom. */
const ZoomLevel: React.FC = () => {
    const { t } = useTranslation();
    const { zoomTo } = useReactFlow();
    const zoom = useStore(
        (state) => `${Math.round(state.transform[2] * 100)}%`
    );

    return (
        <ToolButton
            label={t('toolbar.reset_zoom', { zoom })}
            className={`${barButtonWithText} w-11 px-0 tabular-nums`}
            onClick={() => zoomTo(1, { duration: ZOOM_DURATION })}
        >
            {zoom}
        </ToolButton>
    );
};

const ObjectCounts: React.FC = () => {
    const { t } = useTranslation();
    const { tables, relationships } = useDiagram();
    const viewCount = useMemo(
        () => tables.filter((table) => table.isView).length,
        [tables]
    );
    const relationshipCount = useMemo(
        () => countRelationships(relationships),
        [relationships]
    );

    return (
        <p className="hidden truncate px-1.5 text-xs text-muted-foreground tabular-nums @xl:block">
            {[
                t('toolbar.table_count', { count: tables.length - viewCount }),
                ...(viewCount > 0
                    ? [t('toolbar.view_count', { count: viewCount })]
                    : []),
                t('toolbar.relationship_count', { count: relationshipCount }),
            ].join(' · ')}
        </p>
    );
};

export interface StatusBarProps {
    overlappingTableCount: number;
    onShowOverlappingTables: () => void;
}

/** Below the canvas: undo, what the diagram holds, and which part is in view. */
export const StatusBar: React.FC<StatusBarProps> = React.memo(
    ({ overlappingTableCount, onShowOverlappingTables }) => {
        const { t } = useTranslation();
        const { undo, redo, hasUndo, hasRedo } = useHistory();
        const { zoomIn, zoomOut } = useReactFlow();
        const { showAll } = useCanvas();
        const { highlightedCustomType, highlightCustomTypeId } = useDiagram();
        const { showMiniMapOnCanvas, setShowMiniMapOnCanvas } =
            useLocalConfig();
        const { isSupported, isFullscreen, toggleFullscreen } = useFullscreen();
        const { isMd: isDesktop } = useBreakpoint('md');

        return (
            <div
                role="toolbar"
                aria-label={t('toolbar.status_bar')}
                className="@container h-11 shrink-0 border-t bg-card md:h-9"
            >
                <div className="flex h-full items-center px-1">
                    <ToolButton
                        label={t('toolbar.undo')}
                        shortcut={KeyboardShortcutAction.UNDO}
                        disabled={!hasUndo}
                        className={barButton}
                        onClick={undo}
                    >
                        <Undo2 />
                    </ToolButton>
                    <ToolButton
                        label={t('toolbar.redo')}
                        shortcut={KeyboardShortcutAction.REDO}
                        disabled={!hasRedo}
                        className={barButton}
                        onClick={redo}
                    >
                        <Redo2 />
                    </ToolButton>
                    <BarSeparator />
                    <ObjectCounts />
                    <div className="ml-auto flex shrink-0 items-center">
                        {overlappingTableCount > 0 ? (
                            <ToolButton
                                label={t(
                                    'toolbar.highlight_overlapping_tables'
                                )}
                                className={`${barButtonWithText} text-warning hover:bg-warning/15 hover:text-warning`}
                                onClick={onShowOverlappingTables}
                            >
                                <TriangleAlert />
                                <span className="hidden @3xl:inline">
                                    {t('toolbar.overlapping_table_count', {
                                        count: overlappingTableCount,
                                    })}
                                </span>
                            </ToolButton>
                        ) : null}
                        {highlightedCustomType ? (
                            <ToolButton
                                label={t(
                                    'toolbar.custom_type_highlight_tooltip',
                                    { typeName: highlightedCustomType.name }
                                )}
                                className={`${barButtonWithText} text-warning hover:bg-warning/15 hover:text-warning`}
                                onClick={() => highlightCustomTypeId(undefined)}
                            >
                                <CustomTypeIcon />
                                <span className="hidden max-w-32 truncate font-mono @2xl:inline">
                                    {highlightedCustomType.name}
                                </span>
                                <X className="size-3.5!" />
                            </ToolButton>
                        ) : null}
                        {overlappingTableCount > 0 || highlightedCustomType ? (
                            <BarSeparator />
                        ) : null}
                        <ToolButton
                            label={t('toolbar.zoom_out')}
                            shortcut={KeyboardShortcutAction.ZOOM_OUT}
                            className={barButton}
                            onClick={() => zoomOut({ duration: ZOOM_DURATION })}
                        >
                            <Minus />
                        </ToolButton>
                        <ZoomLevel />
                        <ToolButton
                            label={t('toolbar.zoom_in')}
                            shortcut={KeyboardShortcutAction.ZOOM_IN}
                            className={barButton}
                            onClick={() => zoomIn({ duration: ZOOM_DURATION })}
                        >
                            <Plus />
                        </ToolButton>
                        <BarSeparator />
                        <ToolButton
                            label={t('toolbar.show_all')}
                            shortcut={KeyboardShortcutAction.SHOW_ALL}
                            className={barButton}
                            onClick={() => showAll()}
                        >
                            <Scan />
                        </ToolButton>
                        {isDesktop ? (
                            <ToolButton
                                label={
                                    showMiniMapOnCanvas
                                        ? t('toolbar.hide_minimap')
                                        : t('toolbar.show_minimap')
                                }
                                aria-pressed={showMiniMapOnCanvas}
                                className={barButton}
                                onClick={() =>
                                    setShowMiniMapOnCanvas(!showMiniMapOnCanvas)
                                }
                            >
                                <MapIcon />
                            </ToolButton>
                        ) : null}
                        {isDesktop && isSupported ? (
                            <ToolButton
                                label={
                                    isFullscreen
                                        ? t('toolbar.exit_fullscreen')
                                        : t('toolbar.fullscreen')
                                }
                                shortcut={
                                    KeyboardShortcutAction.TOGGLE_FULLSCREEN
                                }
                                className={barButton}
                                onClick={() => void toggleFullscreen()}
                            >
                                {isFullscreen ? <Minimize2 /> : <Maximize2 />}
                            </ToolButton>
                        ) : null}
                    </div>
                </div>
            </div>
        );
    }
);

StatusBar.displayName = 'StatusBar';
