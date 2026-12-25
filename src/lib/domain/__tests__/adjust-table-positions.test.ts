import { describe, expect, it } from 'vitest';
import type { Area } from '../area';
import type { DBRelationship } from '../db-relationship';
import type { DBTable } from '../db-table';
import type { Note } from '../note';
import {
    adjustTablePositions,
    getTableDimensions,
    MAX_TABLE_SIZE,
    MID_TABLE_SIZE,
} from '../db-table';

const createRandom = (seed: number) => () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
};

/** Tables of very different widths and heights, as real schemas have. */
const createDiagram = ({
    count,
    links,
    seed,
    schemas = 1,
}: {
    count: number;
    links: number;
    seed: number;
    schemas?: number;
}) => {
    const random = createRandom(seed);
    const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)];
    const tables: DBTable[] = Array.from({ length: count }, (_, i) => ({
        id: `t${i}`,
        name: `table_${i}`,
        schema: `s${i % schemas}`,
        x: 0,
        y: 0,
        width: pick([undefined, undefined, MID_TABLE_SIZE, MAX_TABLE_SIZE]),
        expanded: random() < 0.3,
        fields: Array.from(
            { length: 1 + Math.floor(random() * 30) },
            (_, f) => ({
                id: `t${i}f${f}`,
                name: `c${f}`,
                type: { id: 'int', name: 'int' },
                primaryKey: f === 0,
                unique: f === 0,
                nullable: f > 0,
                createdAt: 0,
            })
        ),
        indexes: [],
        color: '#fff',
        isView: false,
        createdAt: 0,
    }));
    const relationships: DBRelationship[] = Array.from(
        { length: links },
        (_, i) => {
            const source = pick(tables);
            const target = pick(tables);
            return {
                id: `r${i}`,
                name: `fk_${i}`,
                sourceTableId: source.id,
                targetTableId: target.id,
                sourceFieldId: source.fields[0].id,
                targetFieldId: target.fields[0].id,
                sourceCardinality: 'one',
                targetCardinality: 'many',
                createdAt: 0,
            };
        }
    );
    return { tables, relationships };
};

interface Rect {
    id: string;
    left: number;
    right: number;
    top: number;
    bottom: number;
}

const rectOf = (table: DBTable): Rect => {
    const { width, height } = getTableDimensions(table);
    return {
        id: table.id,
        left: table.x,
        right: table.x + width,
        top: table.y,
        bottom: table.y + height,
    };
};

const boxRect = (box: Area | Note): Rect => ({
    id: box.id,
    left: box.x,
    right: box.x + box.width,
    top: box.y,
    bottom: box.y + box.height,
});

const touches = (a: Rect, b: Rect) =>
    a.left < b.right &&
    b.left < a.right &&
    a.top < b.bottom &&
    b.top < a.bottom;

const findOverlaps = (rects: Rect[]) => {
    const overlaps: string[] = [];
    rects.forEach((a, i) =>
        rects.slice(i + 1).forEach((b) => {
            if (touches(a, b)) overlaps.push(`${a.id}+${b.id}`);
        })
    );
    return overlaps;
};

describe('adjustTablePositions', () => {
    it.each([
        { count: 6, links: 5, seed: 1 },
        { count: 20, links: 25, seed: 2 },
        { count: 60, links: 80, seed: 3 },
        { count: 60, links: 10, seed: 4 },
        { count: 60, links: 0, seed: 5 },
        // 100 connected tables and more use a plain grid.
        { count: 150, links: 260, seed: 6 },
    ])(
        'no table covers another: $count tables, $links relationships',
        (options) => {
            const tables = adjustTablePositions(createDiagram(options));
            expect(findOverlaps(tables.map(rectOf))).toEqual([]);
        }
    );

    it('a tall table is not placed over a short one below it', () => {
        const { tables, relationships } = createDiagram({
            count: 2,
            links: 0,
            seed: 7,
        });
        const [short, tall] = tables;
        short.fields = short.fields.slice(0, 1);
        tall.expanded = true;
        tall.fields = Array.from({ length: 40 }, (_, f) => ({
            ...short.fields[0],
            id: `tall${f}`,
        }));
        relationships.push(
            ...[0, 1, 2].map(
                (i): DBRelationship => ({
                    id: `r${i}`,
                    name: `fk_${i}`,
                    sourceTableId: short.id,
                    targetTableId: tall.id,
                    sourceFieldId: short.fields[0].id,
                    targetFieldId: tall.fields[i].id,
                    sourceCardinality: 'one',
                    targetCardinality: 'many',
                    createdAt: 0,
                })
            )
        );
        const arranged = adjustTablePositions({ tables, relationships });
        expect(findOverlaps(arranged.map(rectOf))).toEqual([]);
    });

    it('gives every schema of an import its own part of the canvas', () => {
        const tables = adjustTablePositions({
            ...createDiagram({ count: 40, links: 40, seed: 8, schemas: 4 }),
            mode: 'perSchema',
        });
        expect(findOverlaps(tables.map(rectOf))).toEqual([]);

        const schemas = ['s0', 's1', 's2', 's3'].map((schema): Rect => {
            const rects = tables
                .filter((table) => table.schema === schema)
                .map(rectOf);
            return {
                id: schema,
                left: Math.min(...rects.map((r) => r.left)),
                right: Math.max(...rects.map((r) => r.right)),
                top: Math.min(...rects.map((r) => r.top)),
                bottom: Math.max(...rects.map((r) => r.bottom)),
            };
        });
        expect(findOverlaps(schemas)).toEqual([]);
    });

    it('does not cover notes', () => {
        const notes: Note[] = [0, 1, 2].map((i) => ({
            id: `n${i}`,
            content: 'Read me',
            x: 150 + i * 700,
            y: 150 + i * 400,
            width: 300,
            height: 200,
            color: '#fff',
        }));
        for (const count of [12, 150]) {
            const tables = adjustTablePositions({
                ...createDiagram({ count, links: count * 2, seed: 12 }),
                notes,
            });
            expect(
                findOverlaps([...tables.map(rectOf), ...notes.map(boxRect)])
            ).toEqual([]);
        }
    });

    it('does not make a tall strip of a large schema', () => {
        const tables = adjustTablePositions(
            createDiagram({ count: 400, links: 500, seed: 13 })
        ).map(rectOf);
        const width =
            Math.max(...tables.map((r) => r.right)) -
            Math.min(...tables.map((r) => r.left));
        const height =
            Math.max(...tables.map((r) => r.bottom)) -
            Math.min(...tables.map((r) => r.top));
        expect(height / width).toBeLessThan(1.5);
        expect(width / height).toBeLessThan(2);
    });

    it('free tables stay out of areas, tables in areas stay where they are', () => {
        const { tables, relationships } = createDiagram({
            count: 30,
            links: 30,
            seed: 9,
        });
        const area: Area = {
            id: 'area',
            name: 'Billing',
            x: 0,
            y: 0,
            width: 1200,
            height: 1200,
            color: '#fff',
        };
        const inside = tables.slice(0, 2);
        inside.forEach((table, i) => {
            table.expanded = false;
            // Close to the edge, but inside.
            table.x = 5 + i * 600;
            table.y = 5;
        });
        const free = tables.slice(2);
        free.forEach((table) => {
            table.x = 5000;
            table.y = 5000;
        });

        const arranged = adjustTablePositions({
            tables,
            relationships,
            areas: [area],
        });
        const byId = new Map(arranged.map((table) => [table.id, table]));
        expect(
            inside.map((table) => [
                byId.get(table.id)?.x,
                byId.get(table.id)?.y,
            ])
        ).toEqual([
            [5, 5],
            [605, 5],
        ]);
        expect(findOverlaps(arranged.map(rectOf))).toEqual([]);
        for (const table of free) {
            expect(
                touches(rectOf(byId.get(table.id)!), boxRect(area)),
                table.id
            ).toBe(false);
        }
    });

    it('arranges 300 tables quickly', () => {
        const diagram = createDiagram({ count: 300, links: 400, seed: 10 });
        const start = performance.now();
        const tables = adjustTablePositions(diagram);
        const duration = performance.now() - start;
        expect(findOverlaps(tables.map(rectOf))).toEqual([]);
        // About 10 ms on a laptop; generous so that a busy machine passes.
        expect(duration).toBeLessThan(1000);
    });
});
