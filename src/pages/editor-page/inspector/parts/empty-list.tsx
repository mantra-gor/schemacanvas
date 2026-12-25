import React from 'react';
import type { LucideIcon } from 'lucide-react';

export interface EmptyListProps {
    icon: LucideIcon;
    text: string;
    /** The button that adds the first item. */
    children?: React.ReactNode;
}

export const EmptyList: React.FC<EmptyListProps> = ({
    icon: Icon,
    text,
    children,
}) => (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
        <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <Icon className="size-5" />
        </span>
        <p className="text-[13px] text-balance text-muted-foreground">{text}</p>
        {children}
    </div>
);
