import React from 'react';
import { cn } from '@/lib/utils';

const badges = {
    primary: {
        text: 'PK',
        className: 'bg-key-primary text-key-primary-foreground',
    },
    foreign: {
        text: 'FK',
        className: 'bg-key-foreign text-key-foreign-foreground',
    },
    unique: {
        text: 'UQ',
        className: 'bg-key-unique text-key-unique-foreground',
    },
};

/** Marks the columns that are keys. */
export const KeyBadge: React.FC<{ kind: keyof typeof badges }> = ({ kind }) => (
    <span
        className={cn(
            'shrink-0 rounded-xs px-1 font-mono text-[9px] leading-3.5 font-semibold',
            badges[kind].className
        )}
    >
        {badges[kind].text}
    </span>
);
