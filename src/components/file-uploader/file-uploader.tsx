import React, { useCallback, useState } from 'react';
import { CircleAlert, FileCheck2, FileUp, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useFileDrop } from '@/hooks/use-file-drop';
import { cn } from '@/lib/utils';
import { Button } from '../button/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '../tooltip/tooltip';

export interface FileUploaderProps {
    file: File | null;
    onFileChange: (file: File | null) => void;
    /** The endings of the files that can be chosen, such as ".json". */
    extensions: string[];
}

/** Takes one file: chosen, or dropped anywhere on the page. */
export const FileUploader: React.FC<FileUploaderProps> = ({
    file,
    onFileChange,
    extensions,
}) => {
    const { t } = useTranslation();
    const [isRefused, setIsRefused] = useState(false);

    const handleFile = useCallback(
        (file: File) => {
            const isSupported = extensions.some((extension) =>
                file.name.toLowerCase().endsWith(extension)
            );
            setIsRefused(!isSupported);
            if (isSupported) onFileChange(file);
        },
        [extensions, onFileChange]
    );
    const isDragging = useFileDrop(handleFile);
    const removeLabel = t('import_diagram_dialog.remove_file', {
        name: file?.name,
    });

    return (
        <div className="flex flex-col gap-2.5">
            <label
                className={cn(
                    'flex cursor-pointer flex-col items-center gap-3 rounded-lg border border-dashed px-5 py-8 text-center text-sm font-medium transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring',
                    isDragging
                        ? 'border-ring bg-selected text-selected-foreground'
                        : 'border-input bg-muted/50 hover:border-ring hover:bg-muted'
                )}
            >
                <input
                    type="file"
                    accept={extensions.join(',')}
                    className="sr-only"
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        // So that the same file can be chosen again
                        e.target.value = '';
                        if (file) handleFile(file);
                    }}
                />
                <span className="flex size-10 items-center justify-center rounded-lg border bg-background text-foreground">
                    <FileUp className="size-5" />
                </span>
                {t(
                    isDragging
                        ? 'import_diagram_dialog.drop_file'
                        : file
                          ? 'import_diagram_dialog.choose_other_file'
                          : 'import_diagram_dialog.choose_file'
                )}
            </label>
            {isRefused ? (
                <p
                    role="alert"
                    className="flex gap-2 text-sm wrap-break-word text-danger"
                >
                    <CircleAlert className="mt-0.5 size-4 shrink-0" />
                    {t('import_diagram_dialog.file_type_not_supported', {
                        extensions: extensions.join(', '),
                    })}
                </p>
            ) : null}
            {file ? (
                <div className="flex items-center gap-3 rounded-lg border py-1.5 pr-1.5 pl-3 text-sm">
                    <FileCheck2 className="size-4 shrink-0 text-success" />
                    <span className="min-w-0 flex-1 truncate" title={file.name}>
                        {file.name}
                    </span>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-8 text-muted-foreground max-sm:size-10"
                                aria-label={removeLabel}
                                onClick={() => onFileChange(null)}
                            >
                                <X />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>{removeLabel}</TooltipContent>
                    </Tooltip>
                </div>
            ) : null}
        </div>
    );
};
