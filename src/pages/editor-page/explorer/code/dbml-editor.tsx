import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { useDiagram } from '@/hooks/use-diagram';
import {
    CodeSnippet,
    type CodeSnippetAction,
} from '@/components/code-snippet/code-snippet';
import type { Diagram } from '@/lib/domain/diagram';
import { ToastAction } from '@/components/toast/toast';
import { useToast } from '@/components/toast/use-toast';
import { setupDBMLLanguage } from '@/components/code-snippet/languages/dbml-language';
import {
    AlertCircle,
    ArrowLeftRight,
    Check,
    Download,
    Pencil,
    PencilOff,
    Undo2,
    X,
} from 'lucide-react';
import {
    describeDBMLOmissions,
    generateDBMLFromDiagram,
    type DBMLExportResult,
} from '@/lib/dbml/dbml-export/dbml-export';
import { downloadDiagramDBML } from '@/lib/dbml/dbml-export/download-dbml';
import { useDiff } from '@/context/diff-context/use-diff';
import { applyDBMLText } from '@/lib/dbml/apply-dbml/apply-dbml-text';
import { parseDBMLError } from '@/lib/dbml/dbml-import/dbml-import-error';
import {
    clearErrorHighlight,
    highlightErrorLine,
} from '@/components/code-snippet/dbml/utils';
import { registerDBMLCompletionProvider } from '@/components/code-snippet/dbml/dbml-completion-provider';
import type * as monaco from 'monaco-editor';
import type { Monaco } from '@monaco-editor/react';
import { useTranslation } from 'react-i18next';
import { getDBMLDraft, setDBMLDraft, type DBMLFormat } from './dbml-drafts';

export interface DBMLEditorProps {}

interface Failure {
    dbml: string;
    title: string;
    message: string;
}

const PREVIEW_DELAY_MS = 1000;

const textOf = (generated: DBMLExportResult, format: DBMLFormat): string =>
    format === 'inline' ? generated.inlineDbml : generated.standardDbml;

const describeWarnings = (diagram: Diagram): string => {
    const warnings: string[] = [];

    const tablesWithUnnamedFields = (diagram.tables ?? []).filter((table) =>
        table.fields.some((field) => field.name === '')
    );
    if (tablesWithUnnamedFields.length > 0) {
        const names = new Set(tablesWithUnnamedFields.map(({ name }) => name));
        warnings.push(
            `Some fields had empty names in tables: [${[...names].join(', ')}] and were excluded from the DBML export.`
        );
    }

    const omissions = describeDBMLOmissions(diagram);
    if (omissions.length > 0) {
        warnings.push(
            `${omissions.join('. ')}. Editing the DBML keeps them unchanged.`
        );
    }

    return warnings.join(' ');
};

/** Must be mounted per diagram (`key`): an edit belongs to the open one. */
export const DBMLEditor: React.FC<DBMLEditorProps> = () => {
    const { currentDiagram, updateDiagramData, discardPreview, readonly } =
        useDiagram();
    const { calculateDiff, resetDiff, setIsEditPending } = useDiff();
    const { toast } = useToast();
    const { t } = useTranslation();

    const generated = useMemo(
        () => generateDBMLFromDiagram(currentDiagram),
        [currentDiagram]
    );

    // An edit that was left waiting goes on, unless the diagram says
    // something else by now.
    const [initialDraft] = useState(() => getDBMLDraft(currentDiagram.id));
    const [draft] = useState(() =>
        initialDraft &&
        initialDraft.original === textOf(generated, initialDraft.format)
            ? initialDraft
            : undefined
    );
    const [discardedDbml, setDiscardedDbml] = useState(
        draft ? undefined : initialDraft?.dbml
    );

    const [dbmlFormat, setDbmlFormat] = useState(draft?.format ?? 'inline');
    const generatedDbml = textOf(generated, dbmlFormat);
    const [isEditMode, setIsEditMode] = useState(!!draft);
    // Only set while the text differs from what the diagram says
    const [editedDbml, setEditedDbml] = useState(draft?.dbml);
    const isEdited = editedDbml !== undefined;
    const [isAccepting, setIsAccepting] = useState(false);
    const [failure, setFailure] = useState<Failure>();
    const [editWarning, setEditWarning] = useState('');
    const [dismissedWarning, setDismissedWarning] = useState('');
    const [isEditButtonEmphasized, setIsEditButtonEmphasized] = useState(false);

    const editorRef = useRef<monaco.editor.IStandaloneCodeEditor>();
    const decorationsRef = useRef<monaco.editor.IEditorDecorationsCollection>();
    const disposablesRef = useRef<monaco.IDisposable[]>([]);
    const emphasisTimeoutRef = useRef<ReturnType<typeof setTimeout>>();

    useEffect(() => {
        if (discardedDbml !== undefined) {
            setDiscardedDbml(undefined);
            toast({
                title: t('dbml_editor.edit_discarded.title'),
                description: t('dbml_editor.edit_discarded.description'),
                action: (
                    <ToastAction
                        altText={t('dbml_editor.edit_discarded.copy')}
                        onClick={() =>
                            void navigator.clipboard.writeText(discardedDbml)
                        }
                    >
                        {t('dbml_editor.edit_discarded.copy')}
                    </ToastAction>
                ),
            });
        }
    }, [discardedDbml, toast, t]);

    useEffect(() => {
        setDBMLDraft(
            currentDiagram.id,
            editedDbml === undefined
                ? undefined
                : {
                      dbml: editedDbml,
                      format: dbmlFormat,
                      original: generatedDbml,
                  }
        );
    }, [currentDiagram.id, editedDbml, dbmlFormat, generatedDbml]);

    useEffect(() => {
        if (!isEdited) {
            return;
        }
        const warnBeforeLosingEdit = (event: BeforeUnloadEvent) =>
            event.preventDefault();
        window.addEventListener('beforeunload', warnBeforeLosingEdit);
        return () =>
            window.removeEventListener('beforeunload', warnBeforeLosingEdit);
    }, [isEdited]);

    useEffect(() => {
        if (generated.error) {
            toast({
                title: 'DBML Export Error',
                description: `Could not generate DBML: ${generated.error.substring(0, 100)}${generated.error.length > 100 ? '...' : ''}`,
                variant: 'destructive',
            });
        }
    }, [generated.error, toast]);

    const diagramWarning = useMemo(
        () => describeWarnings(currentDiagram),
        [currentDiagram]
    );
    const warning = isEdited ? editWarning : diagramWarning;

    /** What the diagram becomes with this text; remembers the last answer */
    const readEdit = useMemo(() => {
        let last:
            | { dbml: string; result: ReturnType<typeof applyDBMLText> }
            | undefined;
        return (dbml: string) => {
            if (last?.dbml !== dbml) {
                last = {
                    dbml,
                    result: applyDBMLText({
                        sourceDiagram: currentDiagram,
                        dbml,
                        databaseType: currentDiagram.databaseType,
                    }),
                };
            }
            return last.result;
        };
    }, [currentDiagram]);

    const clearFailure = useCallback(() => {
        clearErrorHighlight(decorationsRef.current);
        setFailure(undefined);
    }, []);

    const showFailure = useCallback(
        (dbml: string, error: unknown) => {
            const syntaxError = parseDBMLError(error);
            if (syntaxError) {
                highlightErrorLine({
                    error: syntaxError,
                    model: editorRef.current?.getModel(),
                    editorDecorationsCollection: decorationsRef.current,
                });
                setFailure({
                    dbml,
                    title: 'Syntax Error',
                    message: `${t('import_dbml_dialog.error.description')} Line ${syntaxError.line}: ${syntaxError.message}`,
                });
            } else {
                // The text can be read but does not make sense, e.g. a ref to
                // a column that does not exist.
                clearErrorHighlight(decorationsRef.current);
                setFailure({
                    dbml,
                    title: 'Error',
                    message:
                        error instanceof Error ? error.message : String(error),
                });
            }
        },
        [t]
    );

    // The diagram stays read-only and shows the preview for as long as there
    // is an edit, whichever way it ends: accepted, undone, taken back by
    // typing, or by leaving this section.
    useEffect(() => {
        if (!isEdited) {
            return;
        }
        setIsEditPending(true);
        return () => {
            setIsEditPending(false);
            discardPreview();
            clearFailure();
            setEditWarning('');
        };
    }, [isEdited, setIsEditPending, discardPreview, clearFailure]);

    useEffect(() => {
        if (editedDbml === undefined || isAccepting) {
            return;
        }

        let isOutdated = false;
        const showPreview = async () => {
            try {
                const { diagram, warnings } = await readEdit(editedDbml);
                if (isOutdated) return;

                discardPreview();
                const { foundDiff } = calculateDiff({
                    diagram: currentDiagram,
                    newDiagram: diagram,
                    options: { summaryOnly: true },
                });
                if (!foundDiff) {
                    resetDiff();
                }
                clearFailure();
                setEditWarning(warnings.join('. '));
            } catch (error) {
                // The preview of the last text that could be read stays.
                if (!isOutdated) showFailure(editedDbml, error);
            }
        };
        const timeout = setTimeout(showPreview, PREVIEW_DELAY_MS);
        return () => {
            isOutdated = true;
            clearTimeout(timeout);
        };
    }, [
        editedDbml,
        isAccepting,
        readEdit,
        currentDiagram,
        calculateDiff,
        resetDiff,
        discardPreview,
        clearFailure,
        showFailure,
    ]);

    const endEdit = useCallback(() => {
        setEditedDbml(undefined);
        setIsEditMode(false);
    }, []);

    /** Applies the text as it is now, which may be newer than the preview. */
    const acceptChanges = useCallback(async () => {
        if (editedDbml === undefined) {
            return;
        }
        setIsAccepting(true);
        try {
            const { diagram } = await readEdit(editedDbml);
            const saved = updateDiagramData(diagram);
            endEdit();
            await saved;
        } catch (error) {
            showFailure(editedDbml, error);
        } finally {
            setIsAccepting(false);
        }
    }, [editedDbml, readEdit, updateDiagramData, endEdit, showFailure]);

    const downloadDBML = useCallback(() => {
        const result = downloadDiagramDBML(currentDiagram, {
            inline: dbmlFormat === 'inline',
        });
        if (result.error) {
            toast({
                title: t('export_dbml.failed'),
                description: result.error,
                variant: 'destructive',
            });
        } else if (result.warnings.length > 0) {
            toast({
                title: t('export_dbml.downloaded_with_warnings'),
                description: result.warnings.join('. '),
            });
        }
    }, [currentDiagram, dbmlFormat, toast, t]);

    // The editor calls the handler of the last render, and it also reports
    // changes that did not come from the user.
    const latestRef = useRef({ isEditMode, generatedDbml });
    latestRef.current = { isEditMode, generatedDbml };

    const handleChange = useCallback((value = '') => {
        const { isEditMode, generatedDbml } = latestRef.current;
        if (isEditMode) {
            setEditedDbml(value === generatedDbml ? undefined : value);
        }
    }, []);

    const handleEditorDidMount = useCallback(
        (
            editor: monaco.editor.IStandaloneCodeEditor,
            monacoInstance: Monaco
        ) => {
            editorRef.current = editor;
            decorationsRef.current = editor.createDecorationsCollection();

            disposablesRef.current.forEach((item) => item.dispose());
            disposablesRef.current = [
                registerDBMLCompletionProvider(monacoInstance),
                // Typing outside edit mode points to the button to press.
                editor.onDidAttemptReadOnlyEdit(() => {
                    clearTimeout(emphasisTimeoutRef.current);
                    setIsEditButtonEmphasized(false);
                    requestAnimationFrame(() => {
                        setIsEditButtonEmphasized(true);
                        emphasisTimeoutRef.current = setTimeout(
                            () => setIsEditButtonEmphasized(false),
                            600
                        );
                    });
                }),
            ];
        },
        []
    );

    useEffect(
        () => () => {
            clearTimeout(emphasisTimeoutRef.current);
            disposablesRef.current.forEach((item) => item.dispose());
            disposablesRef.current = [];
        },
        []
    );

    const pendingEditActions: CodeSnippetAction[] = [
        {
            label: 'Accept Changes',
            icon: Check,
            onClick: acceptChanges,
            disabled: isAccepting || failure?.dbml === editedDbml,
            className:
                'h-7 items-center gap-1.5 rounded-md border border-success/40 bg-success/10 px-2.5 py-1.5 text-xs font-medium text-success shadow-xs hover:bg-success/10',
        },
        {
            label: 'Undo Changes',
            icon: Undo2,
            onClick: endEdit,
            disabled: isAccepting,
            className:
                'h-7 items-center gap-1.5 rounded-md border border-danger/40 bg-danger/10 px-2.5 py-1.5 text-xs font-medium text-danger shadow-xs hover:bg-danger/10',
        },
    ];

    const viewActions: CodeSnippetAction[] = [
        {
            label: `Show ${dbmlFormat === 'inline' ? 'Standard' : 'Inline'} Refs`,
            icon: ArrowLeftRight,
            onClick: () =>
                setDbmlFormat((format) =>
                    format === 'inline' ? 'standard' : 'inline'
                ),
        },
        {
            label: t('export_dbml.download'),
            icon: Download,
            onClick: downloadDBML,
        },
        ...(!readonly
            ? [
                  {
                      label: 'Edit',
                      icon: Pencil,
                      onClick: () => setIsEditMode(true),
                      className: isEditButtonEmphasized
                          ? 'dbml-edit-button-emphasis'
                          : undefined,
                  },
              ]
            : []),
    ];

    return (
        <>
            <CodeSnippet
                code={editedDbml ?? generatedDbml}
                actionsTooltipSide="right"
                className="my-0.5"
                allowCopy={!isEditMode}
                actions={
                    isEdited
                        ? pendingEditActions
                        : isEditMode
                          ? [
                                {
                                    label: 'View',
                                    icon: PencilOff,
                                    onClick: endEdit,
                                },
                            ]
                          : viewActions
                }
                editorProps={{
                    height: '100%',
                    defaultLanguage: 'dbml',
                    beforeMount: setupDBMLLanguage,
                    onMount: handleEditorDidMount,
                    options: {
                        wordWrap: 'off',
                        mouseWheelZoom: false,
                        readOnly: !isEditMode || isAccepting,
                        autoClosingBrackets: 'always',
                        autoClosingQuotes: 'always',
                        autoSurround: 'languageDefined',
                    },
                    onChange: handleChange,
                }}
            />
            {isEdited ? (
                <p className="px-1 py-1.5 text-xs text-muted-foreground">
                    {t('dbml_editor.read_only_hint')}
                </p>
            ) : null}
            {warning && warning !== dismissedWarning ? (
                <div className="my-2 rounded-md border border-ring bg-selected p-3">
                    <div className="flex items-start gap-2">
                        <AlertCircle className="mt-0.5 size-4 shrink-0 text-link" />
                        <div className="flex-1">
                            <p className="text-sm font-medium text-link">
                                Warning
                            </p>
                            <p className="mt-0.5 text-xs text-link">
                                {warning}
                            </p>
                        </div>
                        <button
                            onClick={() => setDismissedWarning(warning)}
                            className="-m-1.5 rounded-md p-1.5 text-link hover:bg-foreground/10 max-md:-m-3 max-md:p-3"
                            aria-label="Close warning"
                        >
                            <X className="size-3.5" />
                        </button>
                    </div>
                </div>
            ) : null}
            {isEdited && failure ? (
                <div className="my-2 rounded-md border border-warning/40 bg-warning/15 p-3">
                    <div className="flex gap-2">
                        <AlertCircle className="mt-0.5 size-4 shrink-0 text-warning" />
                        <div className="flex-1">
                            <p className="text-sm font-medium text-warning">
                                {failure.title}
                            </p>
                            <p className="mt-0.5 text-xs text-warning">
                                {failure.message}
                            </p>
                        </div>
                    </div>
                </div>
            ) : null}
        </>
    );
};
