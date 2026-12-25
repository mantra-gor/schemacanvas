import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { focusRing } from '@/components/styles';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';
import { cn } from '@/lib/utils';

export interface LineButtonProps extends React.ComponentPropsWithoutRef<'button'> {
    icon: LucideIcon;
    label: string;
}

/** A small button at the end of a line of the list. */
export const LineButton = React.forwardRef<HTMLButtonElement, LineButtonProps>(
    ({ icon: Icon, label, className, ...props }, ref) => (
        <Tooltip>
            <TooltipTrigger asChild>
                <button
                    ref={ref}
                    type="button"
                    aria-label={label}
                    className={cn(
                        'inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/10 hover:text-foreground aria-expanded:bg-foreground/10 aria-expanded:text-foreground max-md:size-10 [&_svg]:size-4',
                        focusRing,
                        className
                    )}
                    {...props}
                >
                    <Icon />
                </button>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    )
);
LineButton.displayName = 'LineButton';
