import type { DBRelationship } from '@/lib/domain/db-relationship';
import type { DBTable } from '@/lib/domain/db-table';
import { isForeignKeyOnSource } from '@/lib/relationships/relationship-utils';

/** How many rows of a table can take part, as the end of the line says it. */
export type LineEnd = 'one' | 'zero-or-one' | 'many';

const FOOT_LENGTH = 13;
const HALF_WIDTH = 6;
const BAR_DISTANCE = 8;
const CIRCLE_RADIUS = 4;

/** An end takes up this much of its line, which has to be straight there. */
export const LINE_END_LENGTH = 20;

/**
 * The relationships whose foreign key column may be empty, so that a row does
 * not have to refer to anything.
 */
export const getOptionalRelationshipIds = (
    relationships: DBRelationship[],
    tables: DBTable[]
): string[] => {
    const tableById = new Map(tables.map((table) => [table.id, table]));
    const isOptional = (relationship: DBRelationship) => {
        const [tableId, fieldId] = isForeignKeyOnSource(relationship)
            ? [relationship.sourceTableId, relationship.sourceFieldId]
            : [relationship.targetTableId, relationship.targetFieldId];
        return tableById
            .get(tableId)
            ?.fields.some((field) => field.id === fieldId && field.nullable);
    };
    return relationships.filter(isOptional).map(({ id }) => id);
};

/** What the ends of a line say, in crow's foot notation. */
export const getLineEnds = (
    relationship: Pick<
        DBRelationship,
        'sourceCardinality' | 'targetCardinality'
    >,
    isOptional: boolean
): { source: LineEnd; target: LineEnd } => {
    const { sourceCardinality: source, targetCardinality: target } =
        relationship;
    if (!isOptional || (source === 'many' && target === 'many')) {
        return { source, target };
    }
    return isForeignKeyOnSource(relationship)
        ? { source, target: 'zero-or-one' }
        : { source: 'zero-or-one', target };
};

/**
 * An end of a line that leaves a table at (x, y): a crow's foot for many rows,
 * a bar for one, and a circle in addition if there can be none.
 */
export const getLineEndPath = (
    end: LineEnd,
    { x, y, side }: { x: number; y: number; side: 'left' | 'right' }
): string => {
    const awayFromTable = side === 'left' ? -1 : 1;
    const top = y - HALF_WIDTH;
    const bottom = y + HALF_WIDTH;

    if (end === 'many') {
        const heel = x + awayFromTable * FOOT_LENGTH;
        return `M${x},${top}L${heel},${y}M${x},${bottom}L${heel},${y}`;
    }

    const bar = `M${x + awayFromTable * BAR_DISTANCE},${top}V${bottom}`;
    if (end === 'one') {
        return bar;
    }

    const center = x + awayFromTable * (LINE_END_LENGTH - CIRCLE_RADIUS);
    const arc = `a${CIRCLE_RADIUS},${CIRCLE_RADIUS} 0 1 0`;
    const diameter = 2 * CIRCLE_RADIUS;
    return `${bar}M${center - CIRCLE_RADIUS},${y}${arc} ${diameter},0${arc} ${-diameter},0`;
};
