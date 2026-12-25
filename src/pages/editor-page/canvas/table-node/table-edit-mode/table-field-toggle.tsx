import React from 'react';
import { Toggle } from '@/components/toggle/toggle';
import { cn } from '@/lib/utils';

export const TableFieldToggle = React.forwardRef<
    React.ElementRef<typeof Toggle>,
    React.ComponentPropsWithoutRef<typeof Toggle>
>(({ className, ...props }, ref) => (
    <Toggle
        {...props}
        ref={ref}
        className={cn(
            'size-8 p-0 font-mono text-xs [&_svg]:size-3.5',
            className
        )}
    />
));

TableFieldToggle.displayName = Toggle.displayName;
