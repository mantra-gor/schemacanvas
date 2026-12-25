import React from 'react';
import type { RelationshipType } from '@/lib/domain/db-relationship';
import { determineCardinalities } from '@/lib/domain/db-relationship';
import { getLineEndPath, getLineEnds } from './relationship-path';

const WIDTH = 52;
const HEIGHT = 16;
const LEFT = 1;
const RIGHT = WIDTH - 1;
const MIDDLE = HEIGHT / 2;

/** The line of this type of relationship, between the edges of two tables. */
export const RelationshipTypePicture: React.FC<{ type: RelationshipType }> = ({
    type,
}) => {
    const ends = getLineEnds(determineCardinalities(type), false);

    return (
        <svg
            aria-hidden="true"
            width={WIDTH}
            height={HEIGHT}
            className="fill-none stroke-current stroke-[1.5px]"
        >
            <path
                d={`M${LEFT},0V${HEIGHT}M${RIGHT},0V${HEIGHT}`}
                strokeOpacity={0.4}
            />
            <path
                d={[
                    `M${LEFT},${MIDDLE}H${RIGHT}`,
                    getLineEndPath(ends.source, {
                        x: LEFT,
                        y: MIDDLE,
                        side: 'right',
                    }),
                    getLineEndPath(ends.target, {
                        x: RIGHT,
                        y: MIDDLE,
                        side: 'left',
                    }),
                ].join('')}
            />
        </svg>
    );
};
