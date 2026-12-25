import React, { useEffect, useMemo, useState } from 'react';
import type { ScrollAction } from './local-config-context';
import { LocalConfigContext } from './local-config-context';
import type { Theme } from '../theme-context/theme-context';
import { readLocalConfig, writeLocalConfig } from './local-config-storage';

const themes: readonly Theme[] = ['light', 'dark', 'system'];
const scrollActions: readonly ScrollAction[] = ['pan', 'zoom'];
const booleans = ['true', 'false'] as const;

const useStoredChoice = <T extends string>(
    key: string,
    allowedValues: readonly T[],
    defaultValue: T
) => {
    const [value, setValue] = useState<T>(() =>
        readLocalConfig(key, allowedValues, defaultValue)
    );

    useEffect(() => {
        writeLocalConfig(key, value);
    }, [key, value]);

    return [value, setValue] as const;
};

const useStoredBoolean = (key: string, defaultValue: boolean) => {
    const [value, setValue] = useState<boolean>(
        () => readLocalConfig(key, booleans, `${defaultValue}`) === 'true'
    );

    useEffect(() => {
        writeLocalConfig(key, `${value}`);
    }, [key, value]);

    return [value, setValue] as const;
};

export const LocalConfigProvider: React.FC<React.PropsWithChildren> = ({
    children,
}) => {
    const [theme, setTheme] = useStoredChoice('theme', themes, 'system');
    const [scrollAction, setScrollAction] = useStoredChoice(
        'scroll_action',
        scrollActions,
        'pan'
    );
    const [showDBViews, setShowDBViews] = useStoredBoolean(
        'show_db_views',
        true
    );
    const [showCardinality, setShowCardinality] = useStoredBoolean(
        'show_cardinality',
        true
    );
    const [showFieldAttributes, setShowFieldAttributes] = useStoredBoolean(
        'show_field_attributes',
        true
    );
    const [showMiniMapOnCanvas, setShowMiniMapOnCanvas] = useStoredBoolean(
        'show_minimap_on_canvas',
        true
    );

    const value = useMemo(
        (): LocalConfigContext => ({
            theme,
            setTheme,
            scrollAction,
            setScrollAction,
            showDBViews,
            setShowDBViews,
            showCardinality,
            setShowCardinality,
            showFieldAttributes,
            setShowFieldAttributes,
            showMiniMapOnCanvas,
            setShowMiniMapOnCanvas,
        }),
        [
            theme,
            setTheme,
            scrollAction,
            setScrollAction,
            showDBViews,
            setShowDBViews,
            showCardinality,
            setShowCardinality,
            showFieldAttributes,
            setShowFieldAttributes,
            showMiniMapOnCanvas,
            setShowMiniMapOnCanvas,
        ]
    );

    return (
        <LocalConfigContext.Provider value={value}>
            {children}
        </LocalConfigContext.Provider>
    );
};
