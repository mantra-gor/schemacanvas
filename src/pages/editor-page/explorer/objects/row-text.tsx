import React from 'react';
import { Columns3 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FoundText } from './found-text';
import type { ObjectRow } from './object-tree';

export interface RowTextProps {
    row: ObjectRow;
    /** What to call the object: it may have no name of its own. */
    name: string;
    search: string;
}

/**
 * The name of an object, and something quiet behind it. If there is no room
 * for both, the quiet part keeps its size up to half of the place.
 */
export const RowText: React.FC<RowTextProps> = ({
    row: { name: ownName, kind, detail, match, memberIds = [], isHidden },
    name,
    search,
}) => (
    <span
        className={cn(
            'grid min-w-0 flex-1 grid-cols-[minmax(0,max-content)_minmax(0,max-content)] items-baseline gap-2',
            isHidden && 'opacity-55'
        )}
    >
        <span className="flex min-w-0 gap-1">
            <span
                className={cn(
                    'truncate',
                    !ownName && 'text-muted-foreground italic'
                )}
            >
                <FoundText text={name} search={search} />
            </span>
            {memberIds.length > 1 ? (
                <span className="shrink-0 text-muted-foreground">
                    +{memberIds.length - 1}
                </span>
            ) : null}
        </span>
        {match ? (
            <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
                {kind === 'table' || kind === 'view' ? (
                    <Columns3 aria-hidden="true" className="size-3 shrink-0" />
                ) : null}
                <span className="truncate">
                    <FoundText text={match} search={search} />
                </span>
            </span>
        ) : detail ? (
            <span className="truncate text-xs text-muted-foreground">
                <FoundText text={detail} search={search} />
            </span>
        ) : null}
    </span>
);
