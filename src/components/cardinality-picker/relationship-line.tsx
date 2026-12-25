import React from 'react';
import type { Cardinality } from '@/lib/domain/db-relationship';
import { cn } from '@/lib/utils';

export interface RelationshipLineProps {
    source: Cardinality;
    target: Cardinality;
    className?: string;
}

/** From the source on the left to the target on the right. */
const ends = {
    source: { one: 'M7 3V13', many: 'M0 3L10 8L0 13' },
    target: { one: 'M49 3V13', many: 'M56 3L46 8L56 13' },
};

/** The line between two tables: a bar means one, a crow's foot many. */
export const RelationshipLine: React.FC<RelationshipLineProps> = ({
    source,
    target,
    className,
}) => (
    <svg
        viewBox="0 0 56 16"
        strokeWidth="1.5"
        aria-hidden="true"
        className={cn(' h-4 w-14 fill-none stroke-current', className)}
    >
        <path d={`M0 8H56${ends.source[source]}${ends.target[target]}`} />
    </svg>
);
