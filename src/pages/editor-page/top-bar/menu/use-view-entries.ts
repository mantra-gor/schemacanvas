import { useTranslation } from 'react-i18next';
import {
    ChevronsDownUp,
    ChevronsUpDown,
    Maximize2,
    Minimize2,
    PanelLeft,
    PanelRight,
    SunMoon,
} from 'lucide-react';
import { useLayout } from '@/hooks/use-layout';
import { useTheme } from '@/hooks/use-theme';
import { useLocalConfig } from '@/hooks/use-local-config';
import { useTableExpansion } from '@/hooks/use-table-expansion';
import { useFullscreen } from '@/hooks/use-fullscreen';
import { KeyboardShortcutAction } from '@/context/keyboard-shortcuts-context/keyboard-shortcuts';
import type { MenuEntry } from './menu-entries';

export const useViewEntries = (): MenuEntry[] => {
    const { isExplorerOpen, toggleExplorer, isInspectorOpen, toggleInspector } =
        useLayout();
    const { setTheme, theme } = useTheme();
    const {
        scrollAction,
        setScrollAction,
        showCardinality,
        setShowCardinality,
        showFieldAttributes,
        setShowFieldAttributes,
        showMiniMapOnCanvas,
        setShowMiniMapOnCanvas,
        showDBViews,
        setShowDBViews,
    } = useLocalConfig();
    const { expandAllTables, collapseAllTables } = useTableExpansion();
    const {
        isSupported: isFullscreenSupported,
        isFullscreen,
        toggleFullscreen,
    } = useFullscreen();
    const { t } = useTranslation();

    return [
        {
            type: 'action',
            label: isExplorerOpen
                ? t('top_bar.hide_explorer')
                : t('top_bar.show_explorer'),
            icon: PanelLeft,
            onSelect: toggleExplorer,
            shortcut: KeyboardShortcutAction.TOGGLE_SIDE_PANEL,
        },
        {
            type: 'action',
            label: isInspectorOpen
                ? t('top_bar.hide_inspector')
                : t('top_bar.show_inspector'),
            icon: PanelRight,
            onSelect: toggleInspector,
        },
        ...(isFullscreenSupported
            ? [
                  {
                      type: 'action',
                      label: isFullscreen
                          ? t('menu.view.exit_fullscreen')
                          : t('menu.view.enter_fullscreen'),
                      icon: isFullscreen ? Minimize2 : Maximize2,
                      onSelect: toggleFullscreen,
                      shortcut: KeyboardShortcutAction.TOGGLE_FULLSCREEN,
                  } satisfies MenuEntry,
              ]
            : []),
        {
            type: 'sub',
            label: t('menu.view.theme'),
            icon: SunMoon,
            entries: (['system', 'light', 'dark'] as const).map((option) => ({
                type: 'checkbox',
                label: t(`theme.${option}`),
                checked: theme === option,
                onSelect: () => setTheme(option),
            })),
        },
        { type: 'separator' },
        {
            type: 'action',
            label: t('menu.view.expand_all_tables'),
            icon: ChevronsUpDown,
            onSelect: expandAllTables,
        },
        {
            type: 'action',
            label: t('menu.view.collapse_all_tables'),
            icon: ChevronsDownUp,
            onSelect: collapseAllTables,
        },
        { type: 'separator' },
        {
            type: 'checkbox',
            label: t('menu.view.show_cardinality'),
            checked: showCardinality,
            onSelect: () => setShowCardinality(!showCardinality),
        },
        {
            type: 'checkbox',
            label: t('menu.view.show_field_attributes'),
            checked: showFieldAttributes,
            onSelect: () => setShowFieldAttributes(!showFieldAttributes),
        },
        {
            type: 'checkbox',
            label: t('menu.view.show_minimap'),
            checked: showMiniMapOnCanvas,
            onSelect: () => setShowMiniMapOnCanvas(!showMiniMapOnCanvas),
        },
        {
            type: 'checkbox',
            label: t('menu.view.show_views'),
            checked: showDBViews,
            onSelect: () => setShowDBViews(!showDBViews),
        },
        {
            type: 'checkbox',
            label: t('menu.view.zoom_on_scroll'),
            checked: scrollAction === 'zoom',
            onSelect: () =>
                setScrollAction(scrollAction === 'zoom' ? 'pan' : 'zoom'),
        },
    ];
};
