import React from 'react';
import { objectIcons } from '@/components/object-chip/object-icons';

export interface ObjectPairProps {
    kind: 'relationship' | 'dependency';
    first: React.ReactNode;
    second: React.ReactNode;
}

/** The two ends of a new connection, side by side with its icon between. */
export const ObjectPair: React.FC<ObjectPairProps> = ({
    kind,
    first,
    second,
}) => {
    const Icon = objectIcons[kind];
    const end =
        'flex min-w-0 flex-1 flex-col gap-3 rounded-lg border bg-muted/50 p-3.5';

    return (
        <div className="flex items-center max-sm:flex-col max-sm:items-stretch">
            <div className={end}>{first}</div>
            <span className="z-10 -mx-2 flex size-8 shrink-0 items-center justify-center rounded-full border bg-background text-muted-foreground max-sm:mx-auto max-sm:-my-2">
                <Icon className="size-4" />
            </span>
            <div className={end}>{second}</div>
        </div>
    );
};
