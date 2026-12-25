import * as monaco from 'monaco-editor/esm/vs/editor/editor.api.js';
import { themeColor } from '@/lib/theme/theme-color';

/** Monaco has one theme for the whole page, shared by every editor. */
export const EDITOR_THEME = 'schemacanvas';

/**
 * Takes the colours of the code editor from globals.css (--color-code-*). Has
 * to run again when the theme changes: Monaco only knows fixed values.
 */
export const defineEditorTheme = () => {
    const isDark = document.documentElement.classList.contains('dark');
    const code = themeColor('code');
    const text = themeColor('code-foreground');
    const keyword = themeColor('code-keyword');
    const type = themeColor('code-type');
    const string = themeColor('code-string');
    const number = themeColor('code-number');
    const comment = themeColor('code-comment');
    const lineNumber = themeColor('code-line-number');
    const selection = themeColor('code-selection');
    const popover = themeColor('popover');
    const popoverText = themeColor('popover-foreground');
    const border = themeColor('border');
    const accent = themeColor('accent');
    const ring = themeColor('ring');
    const danger = themeColor('danger');
    const warning = themeColor('warning');

    monaco.editor.defineTheme(EDITOR_THEME, {
        base: isDark ? 'vs-dark' : 'vs',
        inherit: false,
        rules: [
            { token: '', foreground: text, background: code },
            { token: 'keyword', foreground: keyword },
            { token: 'type', foreground: type },
            { token: 'predefined', foreground: type },
            { token: 'attribute', foreground: type },
            { token: 'annotation', foreground: comment },
            { token: 'string', foreground: string },
            { token: 'string.key.json', foreground: keyword },
            { token: 'string.invalid', foreground: danger },
            { token: 'number', foreground: number },
            { token: 'comment', foreground: comment },
            { token: 'delimiter', foreground: comment },
            { token: 'operator', foreground: comment },
            // Words such as AND, IN and NOT NULL
            { token: 'operator.sql', foreground: keyword },
            { token: 'identifier', foreground: text },
        ],
        encodedTokensColors: [],
        colors: {
            foreground: text,
            focusBorder: ring,
            'editor.background': code,
            'editor.foreground': text,
            'editorCursor.foreground': ring,
            'editorLineNumber.foreground': lineNumber,
            'editorLineNumber.activeForeground': text,
            'editor.selectionBackground': selection,
            'editor.inactiveSelectionBackground': `${selection}88`,
            'editor.selectionHighlightBackground': `${selection}66`,
            'editor.wordHighlightBackground': `${selection}66`,
            'editor.findMatchBackground': selection,
            'editor.findMatchHighlightBackground': `${selection}88`,
            'editor.lineHighlightBackground': `${accent}66`,
            'editor.lineHighlightBorder': `${accent}00`,
            'editorBracketMatch.background': `${selection}88`,
            'editorBracketMatch.border': ring,
            'editorIndentGuide.background1': border,
            'editor.placeholder.foreground': comment,
            // Brackets look like other delimiters, however deep they are nested
            ...Object.fromEntries(
                ['foreground1', 'foreground2', 'foreground3'].map((level) => [
                    `editorBracketHighlight.${level}`,
                    comment,
                ])
            ),
            'editorBracketHighlight.unexpectedBracket.foreground': danger,
            'editorError.foreground': danger,
            'editorWarning.foreground': warning,
            'editorWidget.background': popover,
            'editorWidget.foreground': popoverText,
            'editorWidget.border': border,
            'widget.shadow': `${themeColor('overlay')}40`,
            'editorHoverWidget.background': popover,
            'editorHoverWidget.border': border,
            'editorSuggestWidget.background': popover,
            'editorSuggestWidget.border': border,
            'editorSuggestWidget.foreground': popoverText,
            'editorSuggestWidget.selectedBackground': accent,
            'editorSuggestWidget.selectedForeground': popoverText,
            'editorSuggestWidget.highlightForeground': keyword,
            'input.background': code,
            'input.foreground': text,
            'input.border': border,
            'inputOption.activeBorder': ring,
            'list.hoverBackground': accent,
            'scrollbar.shadow': `${border}00`,
            'scrollbarSlider.background': `${comment}40`,
            'scrollbarSlider.hoverBackground': `${comment}66`,
            'scrollbarSlider.activeBackground': `${comment}88`,
            'editorOverviewRuler.border': `${border}00`,
        },
    });
};
