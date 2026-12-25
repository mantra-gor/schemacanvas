import React, { useCallback, useEffect, useState } from 'react';
import { Check, PenLine } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { DatabaseIcon } from '@/components/database-icon/database-icon';
import { Input } from '@/components/input/input';
import { focusRing } from '@/components/styles';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';
import { useDiagram } from '@/hooks/use-diagram';
import { useDialog } from '@/hooks/use-dialog';
import { useLayout } from '@/hooks/use-layout';
import { databaseTypeToLabelMap } from '@/lib/databases';
import { databaseEditionToLabelMap } from '@/lib/domain/database-edition';
import { cn } from '@/lib/utils';

export const DiagramName: React.FC = () => {
    const { diagramName, updateDiagramName, currentDiagram, readonly } =
        useDiagram();
    const { isEditingDiagramName, setIsEditingDiagramName: setEditMode } =
        useLayout();
    const editMode = isEditingDiagramName && !readonly;

    const { t } = useTranslation();
    const [editedDiagramName, setEditedDiagramName] = useState(diagramName);
    const inputRef = React.useRef<HTMLInputElement>(null);
    const { openOpenDiagramDialog } = useDialog();

    useEffect(() => {
        setEditedDiagramName(diagramName);
    }, [diagramName, editMode]);

    const commitName = useCallback(() => {
        const name = editedDiagramName.trim();
        if (name && name !== diagramName) {
            updateDiagramName(name);
        }
        setEditMode(false);
    }, [editedDiagramName, diagramName, updateDiagramName, setEditMode]);

    useEffect(() => {
        if (!editMode) {
            return;
        }

        // Wait for a closing menu to hand focus back before taking it
        const timeoutId = setTimeout(() => {
            inputRef.current?.focus();
            inputRef.current?.select();
        }, 50);

        return () => clearTimeout(timeoutId);
    }, [editMode]);

    const isEmpty = !editedDiagramName.trim();
    const { databaseType, databaseEdition } = currentDiagram;

    return (
        <div className="group flex min-w-0 items-center gap-2 px-1">
            <Tooltip>
                <TooltipTrigger asChild>
                    <button
                        type="button"
                        className={cn(
                            // Easier to hit with a finger than it looks
                            'relative shrink-0 rounded-sm max-md:after:absolute max-md:after:-inset-2',
                            focusRing
                        )}
                        aria-label={t('menu.actions.browse')}
                        onClick={() =>
                            openOpenDiagramDialog({ canClose: true })
                        }
                    >
                        <DatabaseIcon
                            databaseType={databaseType}
                            databaseEdition={databaseEdition}
                        />
                    </button>
                </TooltipTrigger>
                <TooltipContent>
                    {databaseTypeToLabelMap[databaseType]}
                    {databaseEdition
                        ? ` · ${databaseEditionToLabelMap[databaseEdition]}`
                        : null}
                </TooltipContent>
            </Tooltip>
            {editMode ? (
                <form
                    className="flex min-w-0 items-center gap-1"
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (!isEmpty) {
                            commitName();
                        }
                    }}
                    onBlur={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget)) {
                            commitName();
                        }
                    }}
                >
                    <Input
                        ref={inputRef}
                        type="text"
                        aria-label={t('rename_diagram')}
                        aria-invalid={isEmpty}
                        placeholder={diagramName}
                        value={editedDiagramName}
                        onChange={(e) => setEditedDiagramName(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                                e.stopPropagation();
                                setEditMode(false);
                            }
                        }}
                        className="h-8 max-w-72 min-w-24 max-md:h-10"
                        style={{
                            width: `${editedDiagramName.length * 8 + 30}px`,
                        }}
                    />
                    <Button
                        type="submit"
                        variant="ghost"
                        size="icon"
                        disabled={isEmpty}
                        aria-label={t('confirm_rename')}
                        title={t('confirm_rename')}
                        className="size-8 shrink-0 max-md:size-10"
                    >
                        <Check />
                    </Button>
                </form>
            ) : (
                <>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <h1
                                className="max-w-72 cursor-text truncate text-sm font-medium"
                                onDoubleClick={() => setEditMode(true)}
                            >
                                {diagramName}
                            </h1>
                        </TooltipTrigger>
                        <TooltipContent>
                            <div className="wrap-break-word">{diagramName}</div>
                            <div className="font-normal opacity-70">
                                {t('tool_tips.double_click_to_edit')}
                            </div>
                        </TooltipContent>
                    </Tooltip>
                    {diagramName && !readonly ? (
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label={t('rename_diagram')}
                            title={t('rename_diagram')}
                            className="-ml-1.5 size-7 shrink-0 text-muted-foreground max-md:hidden"
                            onClick={() => setEditMode(true)}
                        >
                            <PenLine className="size-3.5!" />
                        </Button>
                    ) : null}
                </>
            )}
        </div>
    );
};
