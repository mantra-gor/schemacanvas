import React from 'react';
import { cn } from '@/lib/utils';

/** A card on the desk: the explorer, the canvas and the inspector. */
export const Panel: React.FC<React.ComponentPropsWithoutRef<'section'>> = ({
    className,
    ...props
}) => (
    <section
        className={cn(
            'flex size-full min-h-0 min-w-0 flex-col overflow-hidden bg-card text-card-foreground md:rounded-xl md:border',
            className
        )}
        {...props}
    />
);
