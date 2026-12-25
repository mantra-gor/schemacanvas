import React, { useLayoutEffect, useState, useCallback } from 'react';
import type { EffectiveTheme } from './theme-context';
import { ThemeContext } from './theme-context';
import { useMediaQuery } from 'react-responsive';
import { useLocalConfig } from '@/hooks/use-local-config';
import { useHotkeys } from 'react-hotkeys-hook';
import {
    KeyboardShortcutAction,
    keyboardShortcutsForOS,
} from '../keyboard-shortcuts-context/keyboard-shortcuts';
import { updateBrowserColors } from '@/lib/theme/browser-colors';

/** Switches the colours of globals.css. */
const applyTheme = (theme: EffectiveTheme) => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    updateBrowserColors();
};

export const ThemeProvider: React.FC<React.PropsWithChildren> = ({
    children,
}) => {
    const { theme, setTheme } = useLocalConfig();
    const isDarkSystemTheme = useMediaQuery({
        query: '(prefers-color-scheme: dark)',
    });

    const systemTheme = isDarkSystemTheme ? 'dark' : 'light';
    const chosenTheme = theme === 'system' ? systemTheme : theme;

    // The page has the new colours before anything learns about the new theme:
    // the code editor and exported pictures read the colours from the page.
    const [effectiveTheme, setEffectiveTheme] = useState<EffectiveTheme>(() => {
        applyTheme(chosenTheme);
        return chosenTheme;
    });

    useLayoutEffect(() => {
        applyTheme(chosenTheme);
        setEffectiveTheme(chosenTheme);
    }, [chosenTheme]);

    const handleThemeToggle = useCallback(() => {
        setTheme(chosenTheme === 'dark' ? 'light' : 'dark');
    }, [chosenTheme, setTheme]);

    useHotkeys(
        keyboardShortcutsForOS[KeyboardShortcutAction.TOGGLE_THEME]
            .keyCombination,
        handleThemeToggle,
        {
            preventDefault: true,
            enableOnFormTags: true,
        },
        [handleThemeToggle]
    );

    return (
        <ThemeContext.Provider value={{ theme, setTheme, effectiveTheme }}>
            {children}
        </ThemeContext.Provider>
    );
};
