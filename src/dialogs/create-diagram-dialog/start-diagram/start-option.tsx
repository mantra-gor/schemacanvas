import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface StartOptionProps {
    icon: LucideIcon;
    title: string;
    description: string;
    /** The ending of the files that it opens, such as ".sql". */
    extension?: string;
    /** The one that most people take. */
    primary?: boolean;
    onClick: () => void;
    /** More buttons, below the text. */
    children?: React.ReactNode;
}

/** The first button covers the whole card, so that all of it can be clicked. */
export const StartOption: React.FC<StartOptionProps> = ({
    icon: Icon,
    title,
    description,
    extension,
    primary,
    onClick,
    children,
}) => (
    <li className="group relative flex gap-3.5 rounded-lg border bg-card p-3.5 transition-colors hover:border-ring has-[>div>button:focus-visible]:border-ring has-[>div>button:focus-visible]:ring-2 has-[>div>button:focus-visible]:ring-ring">
        <span
            className={cn(
                'flex size-9 shrink-0 items-center justify-center rounded-md transition-colors',
                primary
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-foreground group-hover:bg-selected group-hover:text-selected-foreground'
            )}
        >
            <Icon className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1">
            <button
                type="button"
                onClick={onClick}
                className="block w-full text-left outline-hidden after:absolute after:inset-0"
            >
                <span className="flex items-baseline gap-2 text-sm font-medium">
                    {title}
                    {extension ? (
                        <span className="font-mono text-2xs font-normal text-muted-foreground">
                            {extension}
                        </span>
                    ) : null}
                </span>
                <span className="block text-[13px] leading-snug text-muted-foreground">
                    {description}
                </span>
            </button>
            {children}
        </div>
        <ArrowRight className="size-4 shrink-0 -translate-x-1 self-center text-muted-foreground opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100 motion-reduce:transition-none" />
    </li>
);
