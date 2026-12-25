import React from 'react';
import { cn } from '@/lib/utils';
import type { ObjectKind } from './object-icons';
import { objectIcons } from './object-icons';

export interface ObjectChipProps {
    kind: ObjectKind;
    /** The colour that the object has in the diagram, if it has one. */
    color?: string;
    className?: string;
}

/** The icon of an object on a small tile in the colour of that object. */
export const ObjectChip: React.FC<ObjectChipProps> = ({
    kind,
    color,
    className,
}) => {
    const Icon = objectIcons[kind];

    return (
        <span
            aria-hidden="true"
            className={cn(
                'inline-flex size-5 shrink-0 items-center justify-center rounded-sm [&_svg]:size-3.5',
                color
                    ? 'text-tag-foreground'
                    : 'bg-muted text-muted-foreground',
                className
            )}
            style={color ? { backgroundColor: color } : undefined}
        >
            <Icon />
        </span>
    );
};
