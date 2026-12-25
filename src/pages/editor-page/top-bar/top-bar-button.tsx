import React from 'react';
import type { LucideIcon } from 'lucide-react';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';
import { focusRing } from '@/components/styles';
import { cn } from '@/lib/utils';

export interface TopBarButtonProps extends React.ComponentPropsWithoutRef<'button'> {
    icon: LucideIcon;
    label: string;
    /** Shows the label beside the icon where there is room for it. */
    withText?: boolean;
    /** The most important button of the bar. */
    primary?: boolean;
}

export const TopBarButton = React.forwardRef<
    HTMLButtonElement,
    TopBarButtonProps
>(
    (
        { icon: Icon, label, withText, primary, className, children, ...props },
        ref
    ) => (
        <Tooltip>
            <TooltipTrigger asChild>
                <button
                    ref={ref}
                    type="button"
                    aria-label={label}
                    className={cn(
                        'inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-1.5 rounded-md px-2 text-[13px] font-medium whitespace-nowrap transition-colors max-md:h-10 max-md:min-w-10 [&_svg]:size-4 [&_svg]:shrink-0',
                        primary
                            ? 'bg-primary text-primary-foreground hover:bg-primary-hover data-[state=open]:bg-primary-hover'
                            : 'text-foreground/75 hover:bg-accent hover:text-foreground aria-pressed:text-highlight data-[state=open]:bg-accent data-[state=open]:text-foreground',
                        focusRing,
                        className
                    )}
                    {...props}
                >
                    <Icon />
                    {withText ? (
                        <span className="hidden xl:inline">{label}</span>
                    ) : null}
                    {children}
                </button>
            </TooltipTrigger>
            <TooltipContent className={withText ? 'xl:hidden' : undefined}>
                {label}
            </TooltipContent>
        </Tooltip>
    )
);
TopBarButton.displayName = 'TopBarButton';
