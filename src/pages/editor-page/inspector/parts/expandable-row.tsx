import React from 'react';
import { cn } from '@/lib/utils';

export interface ExpandableRowProps extends React.ComponentPropsWithoutRef<'li'> {
    isOpen: boolean;
    /** Shown under the line while it is open. */
    details: React.ReactNode;
}

/** A line of a list that opens in place to show everything about its item. */
export const ExpandableRow = React.forwardRef<
    HTMLLIElement,
    ExpandableRowProps
>(({ isOpen, details, className, children, ...props }, ref) => (
    <li
        ref={ref}
        className={cn(
            'group/row rounded-lg border border-transparent',
            isOpen && 'my-1 border-border bg-muted/50',
            className
        )}
        {...props}
    >
        {children}
        {isOpen ? (
            <div className="flex animate-in flex-col gap-2.5 border-t p-2.5 duration-150 fade-in-0 motion-reduce:animate-none">
                {details}
            </div>
        ) : null}
    </li>
));
ExpandableRow.displayName = 'ExpandableRow';
