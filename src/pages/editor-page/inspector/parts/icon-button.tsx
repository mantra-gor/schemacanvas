import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/button/button';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';
import { cn } from '@/lib/utils';

export interface IconButtonProps extends React.ComponentPropsWithoutRef<
    typeof Button
> {
    icon: LucideIcon;
    label: string;
}

/** A small button that is only an icon; the tooltip says what it does. */
export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
    ({ icon: Icon, label, className, ...props }, ref) => (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button
                    ref={ref}
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={label}
                    className={cn(
                        'size-7 text-muted-foreground max-md:size-10',
                        className
                    )}
                    {...props}
                >
                    <Icon />
                </Button>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    )
);
IconButton.displayName = 'IconButton';
