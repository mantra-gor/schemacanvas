import './config.ts';
import React, { useEffect } from 'react';
import type { EditorProps as MonacoEditorProps } from '@monaco-editor/react';
import { Editor as MonacoEditor } from '@monaco-editor/react';
import { useTheme } from '@/hooks/use-theme';
import { defineEditorTheme, EDITOR_THEME } from './editor-theme';

/** The theme is not a choice: every editor follows globals.css. */
export type EditorProps = Omit<MonacoEditorProps, 'theme'>;

export const Editor: React.FC<EditorProps> = ({
    beforeMount,
    options,
    ...props
}) => {
    const { effectiveTheme } = useTheme();

    useEffect(() => {
        defineEditorTheme();
    }, [effectiveTheme]);

    return (
        <MonacoEditor
            {...props}
            theme={EDITOR_THEME}
            beforeMount={(monaco) => {
                defineEditorTheme();
                beforeMount?.(monaco);
            }}
            options={{
                fontFamily: 'var(--font-mono)',
                fontSize: 12.5,
                lineHeight: 20,
                ...options,
            }}
        />
    );
};
