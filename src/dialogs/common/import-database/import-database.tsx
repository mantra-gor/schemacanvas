import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { DatabaseIcon } from '@/components/database-icon/database-icon';
import {
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/dialog/dialog';
import {
    ResizableHandle,
    ResizablePanel,
    ResizablePanelGroup,
} from '@/components/resizable/resizable';
import { useToast } from '@/components/toast/use-toast';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useFileDrop } from '@/hooks/use-file-drop';
import type { DatabaseMetadata } from '@/lib/data/import-metadata/metadata-types/database-metadata';
import { detectDatabaseType } from '@/lib/data/sql-import';
import type { DatabaseEdition } from '@/lib/domain/database-edition';
import { DatabaseType } from '@/lib/domain/database-type';
import { detectImportMethod } from '@/lib/import-method/detect-import-method';
import type { ImportMethod } from '@/lib/import-method/import-method';
import type { ProjectSchema } from '@/lib/project-import/project-source';
import { readTextFile } from '@/lib/read-text-file';
import { cn } from '@/lib/utils';
import { largeDialogFooter, largeDialogHeader } from '../large-dialog';
import { ImportInstructions } from './instructions/import-instructions';
import { formatQueryResult, readQueryResult } from './read-query-result';
import { ScriptEditor } from './script-editor';
import { useImportCheck } from './use-import-check';

/** More would be the data of a database, which nobody needs in a diagram */
const MAX_FILE_MB = 50;

export interface ImportDatabaseProps {
    title: string;
    description: string;
    goBack?: () => void;
    /** Gets the result of the query. May throw; the dialog shows the message */
    onImport: (databaseMetadata?: DatabaseMetadata) => void | Promise<void>;
    onCreateEmptyDiagram?: () => void;
    scriptResult: string;
    setScriptResult: (scriptResult: string) => void;
    databaseType: DatabaseType;
    databaseEdition?: DatabaseEdition;
    setDatabaseEdition: (databaseEdition?: DatabaseEdition) => void;
    importMethod: ImportMethod;
    setImportMethod: (method: ImportMethod) => void;
    importMethods?: ImportMethod[];
    /** Offers what the project has, in the place of a method */
    isProjectShown: boolean;
    setIsProjectShown: (isShown: boolean) => void;
    /** For a new diagram, which takes the database of what it is made from */
    onDatabaseFound?: (
        databaseType: DatabaseType,
        databaseEdition?: DatabaseEdition
    ) => void;
}

/** The contents of a dialog: how to get a schema, and the editor for it. */
export const ImportDatabase: React.FC<ImportDatabaseProps> = ({
    title,
    description,
    goBack,
    onImport,
    onCreateEmptyDiagram,
    scriptResult,
    setScriptResult,
    databaseType,
    databaseEdition,
    setDatabaseEdition,
    importMethod,
    setImportMethod,
    importMethods,
    isProjectShown,
    setIsProjectShown,
    onDatabaseFound,
}) => {
    const { t } = useTranslation();
    const { toast } = useToast();
    const { isMd: isWide } = useBreakpoint('md');
    const [isImporting, setIsImporting] = useState(false);
    const [isSsmsHelpOpen, setIsSsmsHelpOpen] = useState(false);

    const {
        validation,
        errorMessage,
        queryProblem,
        isChecked,
        setIsChecked,
        reportError,
    } = useImportCheck({
        text: scriptResult,
        importMethod,
        databaseType,
        // In the step before this one or, when there is none, in the menu
        jsonImportName: goBack
            ? t('new_diagram_dialog.import_from_file')
            : `${t('menu.actions.import')} > JSON`,
    });

    useEffect(() => {
        // It tells how to raise the limit that cut the result off
        if (queryProblem === 'cut_off') setIsSsmsHelpOpen(true);
    }, [queryProblem]);

    const canImport =
        isChecked &&
        !isImporting &&
        errorMessage.length === 0 &&
        scriptResult.trim().length > 0;
    const fixedSQL =
        isChecked && importMethod === 'ddl' && validation?.errors.length
            ? validation.fixedSQL
            : undefined;

    const handleImport = async () => {
        setIsImporting(true);
        try {
            await onImport(
                importMethod === 'query'
                    ? readQueryResult(scriptResult, databaseType)
                    : undefined
            );
        } catch (error) {
            reportError(error);
        } finally {
            setIsImporting(false);
        }
    };

    const importMethodRef = useRef(importMethod);
    useEffect(() => {
        importMethodRef.current = importMethod;
    }, [importMethod]);

    /** Chooses the method that fits a new text, if that can be told */
    const chooseMethodFor = useCallback(
        (text: string): ImportMethod => {
            const detected = detectImportMethod(text);
            // There is no query for a diagram without a database
            if (
                !detected ||
                (detected === 'query' && databaseType === DatabaseType.GENERIC)
            ) {
                return importMethodRef.current;
            }
            setImportMethod(detected);
            setIsProjectShown(false);
            return detected;
        },
        [setImportMethod, setIsProjectShown, databaseType]
    );

    const handleFile = useCallback(
        async (file: File) => {
            const refuse = (title: string) =>
                toast({ title, variant: 'destructive' });
            if (file.size > MAX_FILE_MB * 1024 * 1024) {
                refuse(
                    t('new_diagram_dialog.import_database.file_too_large', {
                        max: MAX_FILE_MB,
                    })
                );
                return;
            }
            try {
                const text = await readTextFile(file);
                setScriptResult(
                    chooseMethodFor(text) === 'query'
                        ? (formatQueryResult(text) ?? text)
                        : text
                );
            } catch {
                refuse(t('import_diagram_dialog.error.read_failed'));
            }
        },
        [chooseMethodFor, setScriptResult, t, toast]
    );
    const isDraggingFile = useFileDrop(handleFile);

    const openProjectSchema = useCallback(
        ({
            method,
            text,
            databaseType,
            databaseEdition,
            likelyDatabaseType,
        }: ProjectSchema) => {
            const found =
                databaseType ??
                (method === 'ddl' ? detectDatabaseType(text) : null) ??
                likelyDatabaseType;
            if (found) onDatabaseFound?.(found, databaseEdition);
            setImportMethod(method);
            setScriptResult(
                method === 'query' ? (formatQueryResult(text) ?? text) : text
            );
        },
        [onDatabaseFound, setImportMethod, setScriptResult]
    );

    const instructions = (
        <ImportInstructions
            importMethod={importMethod}
            setImportMethod={setImportMethod}
            importMethods={importMethods}
            isProjectShown={isProjectShown}
            setIsProjectShown={setIsProjectShown}
            onOpenProjectSchema={openProjectSchema}
            databaseType={databaseType}
            databaseEdition={databaseEdition}
            setDatabaseEdition={setDatabaseEdition}
            isSsmsHelpOpen={isSsmsHelpOpen}
            setIsSsmsHelpOpen={setIsSsmsHelpOpen}
        />
    );

    const scriptEditor = (
        <ScriptEditor
            importMethod={importMethod}
            isProjectShown={isProjectShown}
            text={scriptResult}
            onEdit={() => setIsChecked(false)}
            onChange={(text) => {
                setScriptResult(text);
                // Typed and taken back again, so there is nothing new to check
                if (text === scriptResult) setIsChecked(true);
            }}
            onPaste={chooseMethodFor}
            onFile={handleFile}
            isDraggingFile={isDraggingFile}
            validation={validation}
            errorMessage={errorMessage}
            isChecked={isChecked}
        />
    );

    return (
        <>
            <DialogHeader
                className={cn(
                    largeDialogHeader,
                    'flex-row items-center gap-3.5'
                )}
            >
                <DatabaseIcon
                    databaseType={databaseType}
                    databaseEdition={databaseEdition}
                    size="lg"
                />
                <div className="min-w-0">
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </div>
            </DialogHeader>
            {isWide ? (
                <ResizablePanelGroup
                    direction="horizontal"
                    className="min-h-0 flex-1"
                >
                    <ResizablePanel
                        defaultSize={41}
                        minSize={30}
                        maxSize={75}
                        className="bg-muted/50"
                    >
                        <div className="h-full overflow-y-auto overscroll-contain p-5">
                            {instructions}
                        </div>
                    </ResizablePanel>
                    <ResizableHandle withHandle />
                    <ResizablePanel minSize={25} className="p-3">
                        {scriptEditor}
                    </ResizablePanel>
                </ResizablePanelGroup>
            ) : (
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                    <div className="border-b bg-muted/50 p-5">
                        {instructions}
                    </div>
                    <div className="h-104 p-3">{scriptEditor}</div>
                </div>
            )}
            <DialogFooter className={largeDialogFooter}>
                {goBack ? (
                    <Button
                        type="button"
                        variant="ghost"
                        className="-ml-2.5 px-2.5"
                        onClick={goBack}
                    >
                        <ArrowLeft />
                        {t('new_diagram_dialog.back')}
                    </Button>
                ) : null}
                <div className="ml-auto flex flex-wrap justify-end gap-2">
                    {onCreateEmptyDiagram ? (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onCreateEmptyDiagram}
                        >
                            {t('new_diagram_dialog.empty_diagram')}
                        </Button>
                    ) : null}
                    {fixedSQL ? (
                        <Button
                            type="button"
                            onClick={() => setScriptResult(fixedSQL)}
                        >
                            {t('new_diagram_dialog.import_database.auto_fix')}
                        </Button>
                    ) : (
                        <Button
                            type="button"
                            disabled={!canImport}
                            onClick={handleImport}
                        >
                            {t('new_diagram_dialog.import')}
                        </Button>
                    )}
                </div>
            </DialogFooter>
        </>
    );
};
