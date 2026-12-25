import React from 'react';
import { CopyPlus, Ellipsis, FolderOpen, PenLine, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/dropdown-menu/dropdown-menu';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';

export interface DiagramRowActionsMenuProps {
    diagramName: string;
    onOpen: () => void;
    onRename: () => void;
    onDuplicate: () => void;
    onDelete: () => void;
}

export const DiagramRowActionsMenu: React.FC<DiagramRowActionsMenuProps> = ({
    diagramName,
    onOpen,
    onRename,
    onDuplicate,
    onDelete,
}) => {
    const { t } = useTranslation();
    const renamingRef = React.useRef(false);
    const label = t('open_diagram_dialog.diagram_actions.label', {
        name: diagramName,
    });

    return (
        <DropdownMenu>
            <Tooltip>
                <TooltipTrigger asChild>
                    <DropdownMenuTrigger asChild>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 text-muted-foreground max-sm:size-10"
                            aria-label={label}
                        >
                            <Ellipsis />
                        </Button>
                    </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent>{label}</TooltipContent>
            </Tooltip>
            <DropdownMenuContent
                align="end"
                onCloseAutoFocus={(e) => {
                    // An open menu keeps the focus to itself, so the name
                    // input can only appear once the menu is closed.
                    if (renamingRef.current) {
                        e.preventDefault();
                        renamingRef.current = false;
                        onRename();
                    }
                }}
            >
                <DropdownMenuItem onSelect={onOpen}>
                    <FolderOpen className="size-4" />
                    {t('open_diagram_dialog.diagram_actions.open')}
                </DropdownMenuItem>
                <DropdownMenuItem
                    onSelect={() => {
                        renamingRef.current = true;
                    }}
                >
                    <PenLine className="size-4" />
                    {t('open_diagram_dialog.diagram_actions.rename')}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={onDuplicate}>
                    <CopyPlus className="size-4" />
                    {t('open_diagram_dialog.diagram_actions.duplicate')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    onSelect={onDelete}
                    className="text-danger focus:text-danger"
                >
                    <Trash2 className="size-4" />
                    {t('open_diagram_dialog.diagram_actions.delete')}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
};
