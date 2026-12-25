import { dbIndexSchema, type DBIndex } from './db-index';
import { dbFieldSchema, type DBField } from './db-field';
import type { DBRelationship } from './db-relationship';
import {
    dbCheckConstraintSchema,
    type DBCheckConstraint,
} from './db-check-constraint';
import { deepCopy, findContainingArea } from '../utils';
import { schemaNameToDomainSchemaName } from './db-schema';
import { z } from 'zod';
import type { Area } from './area';
import type { Note } from './note';
import { areCloserThan, getBoundingRect, type Rect } from '../utils/rect-utils';
import { compareByOrder, compareNames } from '../utils/ordering';
import { defaultTableColor } from '../colors';
import { colorSchema, lengthSchema } from './layout-schemas';

export const MAX_TABLE_SIZE = 450;
export const MID_TABLE_SIZE = 337;
export const MIN_TABLE_SIZE = 224;
export const TABLE_MINIMIZED_FIELDS = 10;

export interface DBTable {
    id: string;
    name: string;
    schema?: string | null;
    x: number;
    y: number;
    fields: DBField[];
    indexes: DBIndex[];
    checkConstraints?: DBCheckConstraint[] | null;
    color: string;
    isView: boolean;
    isMaterializedView?: boolean | null;
    createdAt: number;
    width?: number | null;
    comments?: string | null;
    order?: number | null;
    expanded?: boolean | null;
    parentAreaId?: string | null;
}

export const dbTableSchema: z.ZodType<DBTable> = z.object({
    id: z.string(),
    name: z.string(),
    schema: z.string().or(z.null()).optional(),
    x: lengthSchema,
    y: lengthSchema,
    fields: z.array(dbFieldSchema),
    indexes: z.array(dbIndexSchema),
    checkConstraints: z.array(dbCheckConstraintSchema).or(z.null()).optional(),
    color: colorSchema(defaultTableColor),
    isView: z.boolean(),
    isMaterializedView: z.boolean().or(z.null()).optional(),
    createdAt: z.number(),
    width: lengthSchema.or(z.null()).optional(),
    comments: z.string().or(z.null()).optional(),
    order: z.number().or(z.null()).optional(),
    expanded: z.boolean().or(z.null()).optional(),
    parentAreaId: z.string().or(z.null()).optional(),
});

export const compareTablesByName = (a: DBTable, b: DBTable): number =>
    compareNames(a.name, b.name);

/**
 * The order the user gave the tables. It is the one of the list, of DBML and
 * of exported SQL.
 */
export const compareTables = (a: DBTable, b: DBTable): number =>
    compareByOrder(
        a,
        b,
        () => Number(a.isView) - Number(b.isView) || compareTablesByName(a, b)
    );

export const generateTableKey = ({
    schemaName,
    tableName,
}: {
    schemaName: string | null | undefined;
    tableName: string;
}) => `${schemaNameToDomainSchemaName(schemaName) ?? ''}.${tableName}`;

const LAYOUT_ORIGIN = 100;
const TABLE_GAP = 100;
const SCHEMA_GAP = 200;
/** Free space kept around areas and notes. */
const OBSTACLE_GAP = 50;
/** From this many related tables on, following every relationship makes a tangle. */
const LARGE_LAYOUT_SIZE = 100;
const LAYOUT_ASPECT_RATIO = 1.6;

export const getTableRect = (table: DBTable): Rect => ({
    x: table.x,
    y: table.y,
    ...getTableDimensions(table),
});

/**
 * Fills columns from top to bottom, always the one that is shortest so far.
 * Tables that follow each other in the list end up close to each other. With
 * `centred`, the middle columns are preferred, so that the first tables,
 * which have the most relationships, get the others around them.
 */
const packIntoColumns = (
    tables: DBTable[],
    {
        x: left,
        y: top,
        minWidth = 0,
        centred = false,
        obstacles,
    }: {
        x: number;
        y: number;
        minWidth?: number;
        centred?: boolean;
        obstacles: Rect[];
    }
): Rect[] => {
    const sizes = tables.map(getTableDimensions);
    const columnWidth =
        Math.max(0, ...sizes.map((size) => size.width)) + TABLE_GAP;
    const totalHeight = sizes.reduce(
        (sum, size) => sum + size.height + TABLE_GAP,
        0
    );
    const columnCount = Math.max(
        1,
        Math.ceil(Math.sqrt((totalHeight / columnWidth) * LAYOUT_ASPECT_RATIO)),
        Math.floor((minWidth + TABLE_GAP) / columnWidth)
    );
    const columnBottoms = new Array<number>(columnCount).fill(top);

    return sizes.map((size) => {
        let best: { rect: Rect; column: number; cost: number } | undefined;
        columnBottoms.forEach((bottom, column) => {
            const rect = { x: left + column * columnWidth, y: bottom, ...size };
            for (;;) {
                const hit = obstacles.find((obstacle) =>
                    areCloserThan(rect, obstacle, OBSTACLE_GAP)
                );
                if (!hit) break;
                // At least one pixel, so that rounding cannot stop the loop
                rect.y = Math.max(
                    rect.y + 1,
                    Math.ceil(hit.y + hit.height + OBSTACLE_GAP)
                );
            }
            const fromCentre =
                Math.abs(column - (columnCount - 1) / 2) * columnWidth;
            const cost = rect.y + (centred ? fromCentre / 2 : 0);
            if (!best || cost < best.cost) best = { rect, column, cost };
        });
        const { rect, column } = best!;
        columnBottoms[column] = rect.y + rect.height + TABLE_GAP;
        return rect;
    });
};

/**
 * Moves related tables next to each other, and tables without relationships
 * below them. No table covers another table or an obstacle. Changes the
 * positions of the given tables in place.
 */
export const layoutTables = (
    tables: DBTable[],
    relationships: DBRelationship[],
    obstacles: Rect[] = []
): void => {
    const tableById = new Map(tables.map((table) => [table.id, table]));
    const neighbours = new Map<string, Set<string>>(
        tables.map((table) => [table.id, new Set()])
    );
    relationships.forEach(({ sourceTableId, targetTableId }) => {
        if (
            sourceTableId !== targetTableId &&
            tableById.has(sourceTableId) &&
            tableById.has(targetTableId)
        ) {
            neighbours.get(sourceTableId)!.add(targetTableId);
            neighbours.get(targetTableId)!.add(sourceTableId);
        }
    });
    const neighbourCount = (table: DBTable) => neighbours.get(table.id)!.size;

    const placed = new Map<string, Rect>();
    const place = (table: DBTable, rect: Rect) => {
        table.x = rect.x;
        table.y = rect.y;
        placed.set(table.id, rect);
    };

    // The tables with the most relationships go first
    const relatedTables = tables
        .filter((table) => neighbourCount(table) > 0)
        .sort((a, b) => neighbourCount(b) - neighbourCount(a));

    if (relatedTables.length < LARGE_LAYOUT_SIZE) {
        /** Searches outwards from the wanted position. */
        const findSpot = (table: DBTable, x: number, y: number): Rect => {
            const size = getTableDimensions(table);
            const step = Math.max(size.width, size.height) / 2;
            const rects = [...placed.values()];
            for (let ring = 0; ring < 125; ring++) {
                for (let turn = 0; turn < (ring === 0 ? 1 : 8); turn++) {
                    const angle = (turn * Math.PI) / 4;
                    const rect = {
                        x: Math.round(x + ring * step * Math.cos(angle)),
                        y: Math.round(y + ring * step * Math.sin(angle)),
                        ...size,
                    };
                    if (
                        !rects.some((other) =>
                            areCloserThan(rect, other, TABLE_GAP)
                        ) &&
                        !obstacles.some((other) =>
                            areCloserThan(rect, other, OBSTACLE_GAP)
                        )
                    ) {
                        return rect;
                    }
                }
            }
            const occupied = getBoundingRect([...rects, ...obstacles])!;
            return {
                x: Math.round(x),
                y: Math.ceil(occupied.y + occupied.height + TABLE_GAP),
                ...size,
            };
        };

        const placeWithNeighbours = (table: DBTable, x: number, y: number) => {
            const rect = findSpot(table, x, y);
            place(table, rect);

            const { size: count } = neighbours.get(table.id)!;
            let angle = 0;
            neighbours.get(table.id)!.forEach((neighbourId) => {
                if (placed.has(neighbourId)) return;
                const neighbour = tableById.get(neighbourId)!;
                const { width, height } = getTableDimensions(neighbour);
                placeWithNeighbours(
                    neighbour,
                    rect.x +
                        Math.cos(angle) *
                            ((rect.width + width) / 2 + TABLE_GAP * 2),
                    rect.y +
                        Math.sin(angle) *
                            ((rect.height + height) / 2 + TABLE_GAP * 2)
                );
                angle += (2 * Math.PI) / count;
            });
        };

        relatedTables.forEach((table, index) => {
            if (placed.has(table.id)) return;
            const { width, height } = getTableDimensions(table);
            placeWithNeighbours(
                table,
                LAYOUT_ORIGIN + (index % 6) * (width + TABLE_GAP * 2),
                LAYOUT_ORIGIN + Math.floor(index / 6) * (height + TABLE_GAP * 2)
            );
        });
    } else {
        // Breadth first: every table comes soon after one it is related to
        const ordered = new Set<DBTable>();
        relatedTables.forEach((start) => {
            if (ordered.has(start)) return;
            ordered.add(start);
            const queue = [start];
            for (const table of queue) {
                neighbours.get(table.id)!.forEach((neighbourId) => {
                    const neighbour = tableById.get(neighbourId)!;
                    if (ordered.has(neighbour)) return;
                    ordered.add(neighbour);
                    queue.push(neighbour);
                });
            }
        });
        const orderedTables = [...ordered];
        packIntoColumns(orderedTables, {
            x: LAYOUT_ORIGIN,
            y: LAYOUT_ORIGIN,
            centred: true,
            obstacles,
        }).forEach((rect, i) => place(orderedTables[i], rect));
    }

    const otherTables = tables.filter((table) => neighbourCount(table) === 0);
    const related = getBoundingRect([...placed.values()]);
    packIntoColumns(otherTables, {
        x: related?.x ?? LAYOUT_ORIGIN,
        y: related ? related.y + related.height + TABLE_GAP * 2 : LAYOUT_ORIGIN,
        minWidth: related?.width,
        obstacles,
    }).forEach((rect, i) => place(otherTables[i], rect));
};

/** Puts groups that were laid out on their own next to each other, in rows. */
const spreadGroups = (groups: DBTable[][]): void => {
    const bounds = groups.map(
        (group) => getBoundingRect(group.map(getTableRect))!
    );
    const rowWidth = Math.max(
        ...bounds.map((rect) => rect.width),
        Math.sqrt(
            LAYOUT_ASPECT_RATIO *
                bounds.reduce(
                    (sum, rect) =>
                        sum +
                        (rect.width + SCHEMA_GAP) * (rect.height + SCHEMA_GAP),
                    0
                )
        )
    );

    let x = LAYOUT_ORIGIN;
    let y = LAYOUT_ORIGIN;
    let rowHeight = 0;
    groups.forEach((group, i) => {
        const rect = bounds[i];
        if (x > LAYOUT_ORIGIN && x + rect.width > LAYOUT_ORIGIN + rowWidth) {
            x = LAYOUT_ORIGIN;
            y += rowHeight + SCHEMA_GAP;
            rowHeight = 0;
        }
        group.forEach((table) => {
            table.x += x - rect.x;
            table.y += y - rect.y;
        });
        x += rect.width + SCHEMA_GAP;
        rowHeight = Math.max(rowHeight, rect.height);
    });
};

/**
 * Arranges the tables so that none covers another. Tables inside an area
 * stay where they are; the others stay clear of areas and notes. With
 * `perSchema`, for diagrams that have no layout yet, every schema gets its
 * own part of the canvas.
 */
export const adjustTablePositions = ({
    relationships,
    tables: inputTables,
    areas = [],
    notes = [],
    mode = 'all',
}: {
    tables: DBTable[];
    relationships: DBRelationship[];
    areas?: Area[];
    notes?: Note[];
    mode?: 'all' | 'perSchema';
}): DBTable[] => {
    const tables = deepCopy(inputTables);
    const freeTables =
        areas.length === 0
            ? tables
            : tables.filter((table) => {
                  table.parentAreaId =
                      findContainingArea(table, areas)?.id ?? null;
                  return !table.parentAreaId;
              });

    if (mode === 'perSchema' && areas.length === 0 && notes.length === 0) {
        const schemas = new Map<string, DBTable[]>();
        freeTables.forEach((table) => {
            const schema = table.schema ?? '';
            schemas.set(schema, [...(schemas.get(schema) ?? []), table]);
        });
        const groups = [...schemas.values()];
        groups.forEach((group) => layoutTables(group, relationships));
        if (groups.length > 1) spreadGroups(groups);
    } else {
        layoutTables(freeTables, relationships, [...areas, ...notes]);
    }

    return tables;
};

export const calcTableHeight = (table?: DBTable): number => {
    if (!table) {
        return 300;
    }

    const FIELD_HEIGHT = 32; // h-8 per field
    const TABLE_FOOTER_HEIGHT = 32; // h-8 for show more button
    const TABLE_HEADER_HEIGHT = 42;
    // Calculate how many fields are visible
    const fieldCount = table.fields.length;
    let visibleFieldCount = fieldCount;

    // If not expanded, use minimum of field count and TABLE_MINIMIZED_FIELDS
    if (!table.expanded) {
        visibleFieldCount = Math.min(fieldCount, TABLE_MINIMIZED_FIELDS);
    }

    // Calculate height based on visible fields
    const fieldsHeight = visibleFieldCount * FIELD_HEIGHT;
    const showMoreButtonHeight =
        fieldCount > TABLE_MINIMIZED_FIELDS ? TABLE_FOOTER_HEIGHT : 0;

    return TABLE_HEADER_HEIGHT + fieldsHeight + showMoreButtonHeight;
};

export const getTableDimensions = (
    table: DBTable
): { width: number; height: number } => {
    const height = calcTableHeight(table);
    const width = table.width || MIN_TABLE_SIZE;
    return { width, height };
};
