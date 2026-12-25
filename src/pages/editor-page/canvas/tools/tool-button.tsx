import React from 'react';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';
import { focusRing } from '@/components/styles';
import type { KeyboardShortcutAction } from '@/context/keyboard-shortcuts-context/keyboard-shortcuts';
import { keyboardShortcutsForOS } from '@/context/keyboard-shortcuts-context/keyboard-shortcuts';
import { cn } from '@/lib/utils';

export interface ToolButtonProps extends React.ComponentPropsWithoutRef<'button'> {
    label: string;
    shortcut?: KeyboardShortcutAction;
    tooltipSide?: 'top' | 'right';
}

/** A quiet button of the dock or the status bar, explained by a tooltip. */
export const ToolButton: React.FC<ToolButtonProps> = ({
    label,
    shortcut,
    tooltipSide = 'top',
    className,
    ...props
}) => (
    <Tooltip>
        <TooltipTrigger asChild>
            {/* A disabled button has no mouse events that open the tooltip */}
            <span className="flex">
                <button
                    type="button"
                    aria-label={label}
                    className={cn(
                        'flex items-center justify-center rounded-md text-foreground/75 transition-colors hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-40 aria-pressed:bg-selected aria-pressed:text-selected-foreground [&_svg]:size-4 [&_svg]:shrink-0',
                        focusRing,
                        className
                    )}
                    {...props}
                />
            </span>
        </TooltipTrigger>
        <TooltipContent side={tooltipSide}>
            {label}
            {shortcut ? (
                <span className="ml-2 font-mono text-background/70">
                    {keyboardShortcutsForOS[shortcut].keyCombinationLabel}
                </span>
            ) : null}
        </TooltipContent>
    </Tooltip>
);
