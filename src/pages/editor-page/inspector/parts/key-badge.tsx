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

export interface KeyBadgeProps {
    kind: keyof typeof badges;
}

/** Marks a primary key, a foreign key, or what is unique. */
export const KeyBadge: React.FC<KeyBadgeProps> = ({ kind }) => (
    <span
        className={cn(
            'inline-flex h-4 shrink-0 items-center rounded-xs px-1 font-mono text-[10px] leading-none font-semibold',
            badges[kind].className
        )}
    >
        {badges[kind].text}
    </span>
);
