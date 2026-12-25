import React, { lazy, Suspense, useCallback, useEffect } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Check, Copy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/components/toast/use-toast';
import { cn } from '@/lib/utils';
import { Button } from '../button/button';
import { Spinner } from '../spinner/spinner';
import { Tooltip, TooltipContent, TooltipTrigger } from '../tooltip/tooltip';

// Monaco is large: it must only be reached through this lazy boundary.
export const Editor = lazy(() =>
    import('./code-editor').then((module) => ({
        default: module.Editor,
    }))
);

type EditorType = typeof Editor;

export interface CodeSnippetAction {
    label: string;
    icon: LucideIcon;
    onClick: () => void;
    className?: string;
    disabled?: boolean;
}

type TooltipSide = React.ComponentProps<typeof TooltipContent>['side'];

interface SnippetButtonProps extends CodeSnippetAction {
    tooltipSide?: TooltipSide;
    /** Shows the tooltip without the pointer. */
    isTooltipOpen?: boolean;
}

const SnippetButton: React.FC<SnippetButtonProps> = ({
    label,
    icon: Icon,
    onClick,
    className,
    disabled,
    tooltipSide,
    isTooltipOpen = false,
}) => {
    const [isHovered, setIsHovered] = React.useState(false);

    return (
        <Tooltip open={isTooltipOpen || isHovered} onOpenChange={setIsHovered}>
            <TooltipTrigger asChild>
                {/* A disabled button gets no pointer events */}
                <span>
                    <Button
                        variant="outline"
                        size="icon"
                        className={cn(
                            'size-7 text-muted-foreground max-sm:size-9 [&_svg]:size-3.5',
                            className
                        )}
                        disabled={disabled}
                        onClick={onClick}
                        aria-label={label}
                    >
                        <Icon />
                    </Button>
                </span>
            </TooltipTrigger>
            <TooltipContent side={tooltipSide}>{label}</TooltipContent>
        </Tooltip>
    );
};

export interface CodeSnippetProps {
    className?: string;
    code: string;
    codeToCopy?: string;
    language?: 'sql' | 'shell' | 'dbml';
    loading?: boolean;
    isComplete?: boolean;
    editorProps?: React.ComponentProps<EditorType>;
    actions?: CodeSnippetAction[];
    actionsTooltipSide?: TooltipSide;
    allowCopy?: boolean;
}

export const CodeSnippet: React.FC<CodeSnippetProps> = React.memo(
    ({
        className,
        code,
        codeToCopy,
        loading,
        language = 'sql',
        isComplete = true,
        editorProps,
        actions,
        actionsTooltipSide,
        allowCopy = true,
    }) => {
        const { t } = useTranslation();
        const { toast } = useToast();
        const [isCopied, setIsCopied] = React.useState(false);

        useEffect(() => {
            if (!isCopied) return;
            const timeout = setTimeout(() => setIsCopied(false), 1500);
            return () => clearTimeout(timeout);
        }, [isCopied]);

        const copyToClipboard = useCallback(async () => {
            if (!navigator?.clipboard) {
                toast({
                    title: t('copy_to_clipboard_toast.unsupported.title'),
                    variant: 'destructive',
                    description: t(
                        'copy_to_clipboard_toast.unsupported.description'
                    ),
                });
                return;
            }

            try {
                await navigator.clipboard.writeText(codeToCopy ?? code);
                setIsCopied(true);
            } catch {
                setIsCopied(false);
                toast({
                    title: t('copy_to_clipboard_toast.failed.title'),
                    variant: 'destructive',
                    description: t(
                        'copy_to_clipboard_toast.failed.description'
                    ),
                });
            }
        }, [code, codeToCopy, t, toast]);

        return (
            <div
                className={cn(
                    'relative flex flex-1 justify-center overflow-hidden rounded-lg border bg-code',
                    className
                )}
            >
                {loading ? (
                    <Spinner />
                ) : (
                    <Suspense fallback={<Spinner />}>
                        {isComplete ? (
                            <div className="absolute top-1.5 right-3.5 z-10 flex flex-col gap-1">
                                {allowCopy ? (
                                    <SnippetButton
                                        label={t(
                                            isCopied
                                                ? 'copied'
                                                : 'copy_to_clipboard'
                                        )}
                                        icon={isCopied ? Check : Copy}
                                        onClick={copyToClipboard}
                                        tooltipSide={actionsTooltipSide}
                                        isTooltipOpen={isCopied}
                                    />
                                ) : null}
                                {actions?.map((action, index) => (
                                    <SnippetButton
                                        key={index}
                                        tooltipSide={actionsTooltipSide}
                                        {...action}
                                    />
                                ))}
                            </div>
                        ) : null}

                        <Editor
                            value={code}
                            language={language}
                            loading={<Spinner />}
                            {...editorProps}
                            options={{
                                editContext: false,
                                readOnly: true,
                                automaticLayout: true,
                                scrollBeyondLastLine: false,
                                // Enter after a word typed in full starts a new line
                                acceptSuggestionOnEnter: 'smart',
                                renderValidationDecorations: 'off',
                                lineNumbersMinChars: 3,
                                lineDecorationsWidth: 8,
                                overviewRulerBorder: false,
                                overviewRulerLanes: 0,
                                hideCursorInOverviewRuler: true,
                                contextmenu: false,
                                renderLineHighlightOnlyWhenFocus: true,
                                ...editorProps?.options,
                                guides: {
                                    indentation: false,
                                    ...editorProps?.options?.guides,
                                },
                                scrollbar: {
                                    vertical: 'hidden',
                                    horizontal: 'hidden',
                                    alwaysConsumeMouseWheel: false,
                                    ...editorProps?.options?.scrollbar,
                                },
                                minimap: {
                                    enabled: false,
                                    ...editorProps?.options?.minimap,
                                },
                            }}
                        />
                        {!isComplete ? (
                            <div className="absolute right-2 bottom-2 size-2 animate-blink rounded-full bg-primary" />
                        ) : null}
                    </Suspense>
                )}
            </div>
        );
    }
);

CodeSnippet.displayName = 'CodeSnippet';
