import React from 'react';
import { Toggle } from '@/components/toggle/toggle';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';
import { cn } from '@/lib/utils';

export interface ColumnToggleProps {
    label: string;
    /** Shown instead of the label when pointing at the button. */
    tooltip?: string;
    isOn: boolean;
    onChange: (isOn: boolean) => void;
    disabled?: boolean;
    /** The colours of the tile while it is on. */
    onClassName: string;
    children: React.ReactNode;
}

/** Switches a property of a column in its line: nullable, primary key. */
export const ColumnToggle: React.FC<ColumnToggleProps> = ({
    label,
    tooltip = label,
    isOn,
    onChange,
    disabled,
    onClassName,
    children,
}) => (
    <Tooltip>
        <TooltipTrigger asChild>
            <span className="h-full shrink-0">
                <Toggle
                    aria-label={label}
                    pressed={isOn}
                    onPressedChange={onChange}
                    disabled={disabled}
                    className="group/toggle h-full w-8 min-w-0 bg-transparent p-0 hover:bg-transparent data-[state=on]:bg-transparent max-md:w-10"
                >
                    <span
                        className={cn(
                            'flex size-6 items-center justify-center rounded-md transition-colors max-md:size-7',
                            isOn ? onClassName : 'group-hover/toggle:bg-accent'
                        )}
                    >
                        {children}
                    </span>
                </Toggle>
            </span>
        </TooltipTrigger>
        <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
);
