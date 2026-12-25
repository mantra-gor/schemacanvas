import React, { Suspense, useCallback, useEffect, useRef } from 'react';
import type { LucideIcon } from 'lucide-react';
import { CodeXml, DatabaseZap, FileCode2, FileUp } from 'lucide-react';
import type { editor } from 'monaco-editor';
import { useTranslation } from 'react-i18next';
import { Editor } from '@/components/code-snippet/code-snippet';
import {
    clearErrorHighlight,
    highlightErrorLine,
} from '@/components/code-snippet/dbml/utils';
import { setupDBMLLanguage } from '@/components/code-snippet/languages/dbml-language';
import { Spinner } from '@/components/spinner/spinner';
import { useDebounce } from '@/hooks/use-debounce-v2';
import type { ImportMethod } from '@/lib/import-method/import-method';
import { ImportStatus } from './import-status';
import type { ImportValidation } from './import-validation';
import { OpenFileButton } from './open-file-button';
import { formatQueryResult } from './read-query-result';

const EDITORS: Record<
    ImportMethod,
    { language: string; icon: LucideIcon; label: string }
> = {
    query: {
        language: 'json',
        icon: DatabaseZap,
        label: 'new_diagram_dialog.import_database.editor.query',
    },
    ddl: {
        language: 'sql',
        icon: FileCode2,
        label: 'new_diagram_dialog.methods.ddl',
    },
    dbml: {
        language: 'dbml',
        icon: CodeXml,
        label: 'new_diagram_dialog.methods.dbml',
    },
};

const EDITOR_OPTIONS: editor.IStandaloneEditorConstructionOptions = {
    editContext: false,
    // Pasted text is formatted below, only when it is the result of a query
    formatOnPaste: false,
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    // Enter after a word typed in full starts a new line
    acceptSuggestionOnEnter: 'smart',
    automaticLayout: true,
    guides: { indentation: false },
    lineNumbersMinChars: 3,
    renderValidationDecorations: 'off',
    lineDecorationsWidth: 8,
    overviewRulerBorder: false,
    overviewRulerLanes: 0,
    hideCursorInOverviewRuler: true,
    contextmenu: false,
    // Texts are pasted here, so the key is free to leave the editor
    tabFocusMode: true,
    padding: { top: 10, bottom: 10 },
    scrollbar: {
        verticalScrollbarSize: 8,
        horizontalScrollbarSize: 8,
        alwaysConsumeMouseWheel: false,
    },
};

export interface ScriptEditorProps {
    importMethod: ImportMethod;
    /** The text comes from the project, so nobody is about to paste one */
    isProjectShown: boolean;
    text: string;
    /** Comes once the typing pauses. */
    onChange: (text: string) => void;
    /** Comes with every key. */
    onEdit: () => void;
    /** Returns the method that fits a pasted text. */
    onPaste: (text: string) => ImportMethod;
    onFile: (file: File) => void;
    isDraggingFile: boolean;
    validation: ImportValidation | null;
    errorMessage: string;
    isChecked: boolean;
}

/** Holds the text to import and tells what is in it. */
export const ScriptEditor: React.FC<ScriptEditorProps> = ({
    importMethod,
    isProjectShown,
    text,
    onChange,
    onEdit,
    onPaste,
    onFile,
    isDraggingFile,
    validation,
    errorMessage,
    isChecked,
}) => {
    const { t } = useTranslation();
    const editorRef = useRef<editor.IStandaloneCodeEditor>();
    const decorationsRef = useRef<editor.IEditorDecorationsCollection>();
    const { language, icon: Icon, label } = EDITORS[importMethod];
    const reportChange = useDebounce(onChange, 500);

    // The editor keeps the function that it got when it appeared
    const onPasteRef = useRef(onPaste);
    useEffect(() => {
        onPasteRef.current = onPaste;
    }, [onPaste]);

    const isProjectShownRef = useRef(isProjectShown);
    const setUpEditor = useCallback((editor: editor.IStandaloneCodeEditor) => {
        editorRef.current = editor;
        decorationsRef.current = editor.createDecorationsCollection();
        // Ready to paste. Phones would open their keyboard
        if (
            !isProjectShownRef.current &&
            window.matchMedia('(pointer: fine)').matches
        ) {
            editor.focus();
        }
        editor.onDidPaste(() => {
            const model = editor.getModel();
            if (!model) return;
            const content = model.getValue();
            // Changing SQL or DBML could break it
            if (onPasteRef.current(content) !== 'query') return;
            const formatted = formatQueryResult(content);
            if (formatted === undefined || formatted === content) return;
            editor.executeEdits('format', [
                { range: model.getFullModelRange(), text: formatted },
            ]);
            editor.setPosition({ lineNumber: 1, column: 1 });
            editor.setScrollTop(0);
        });
    }, []);

    const error = isChecked ? validation?.errors[0] : undefined;
    useEffect(() => {
        clearErrorHighlight(decorationsRef.current);
        if (!error) return;
        highlightErrorLine({
            error: { ...error, column: error.column ?? 1 },
            model: editorRef.current?.getModel(),
            editorDecorationsCollection: decorationsRef.current,
        });
    }, [error]);

    const goToLine = useCallback((lineNumber: number) => {
        editorRef.current?.setPosition({ lineNumber, column: 1 });
        editorRef.current?.revealLineInCenter(lineNumber);
        editorRef.current?.focus();
    }, []);

    return (
        <div className="relative flex size-full flex-col overflow-hidden rounded-lg border bg-code">
            <div className="flex shrink-0 items-center gap-2 border-b bg-muted/50 py-1.5 pr-1.5 pl-3 text-xs font-medium">
                <Icon className="size-4 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">{t(label)}</span>
                <OpenFileButton onFile={onFile} />
            </div>
            <div className="min-h-0 flex-1">
                <Suspense fallback={<Spinner />}>
                    <Editor
                        value={text}
                        onChange={(value = '') => {
                            onEdit();
                            reportChange(value);
                        }}
                        language={language}
                        loading={<Spinner />}
                        beforeMount={setupDBMLLanguage}
                        onMount={setUpEditor}
                        options={{
                            ...EDITOR_OPTIONS,
                            ariaLabel: t(label),
                            placeholder: t(
                                `new_diagram_dialog.import_database.editor.empty.${isProjectShown ? 'project' : importMethod}`
                            ),
                        }}
                    />
                </Suspense>
            </div>
            <ImportStatus
                validation={validation}
                errorMessage={errorMessage}
                onGoToLine={goToLine}
            />
            {isDraggingFile ? (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-ring bg-selected/90 text-sm font-medium text-selected-foreground">
                    <FileUp className="size-6" />
                    {t('new_diagram_dialog.import_database.editor.drop')}
                </div>
            ) : null}
        </div>
    );
};
