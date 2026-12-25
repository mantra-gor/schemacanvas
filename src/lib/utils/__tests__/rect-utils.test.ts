import { describe, expect, it } from 'vitest';
import {
    areCloserThan,
    findFreePosition,
    getBoundingRect,
} from '../rect-utils';

const rect = (x: number, y: number, width: number, height: number) => ({
    x,
    y,
    width,
    height,
});

describe('getBoundingRect', () => {
    it('surrounds all rectangles', () => {
        expect(
            getBoundingRect([rect(10, -20, 30, 40), rect(-5, 0, 10, 100)])
        ).toEqual(rect(-5, -20, 45, 120));
    });

    it('has no answer without rectangles', () => {
        expect(getBoundingRect([])).toBeNull();
    });
});

describe('findFreePosition', () => {
    const area = rect(0, 0, 400, 300);

    it('does not move what is already clear', () => {
        expect(findFreePosition(rect(450, 0, 100, 100), [area], 40)).toEqual({
            x: 450,
            y: 0,
        });
    });

    it.each([
        ['right', rect(280, 100, 100, 100), { x: 440, y: 100 }],
        ['left', rect(10, 100, 100, 100), { x: -140, y: 100 }],
        ['down', rect(150, 190, 100, 100), { x: 150, y: 340 }],
        ['up', rect(150, 10, 100, 100), { x: 150, y: -140 }],
    ])('leaves an area on the nearest side: %s', (_, inside, expected) => {
        expect(findFreePosition(inside, [area], 40)).toEqual(expected);
    });

    it('takes another way when the nearest side is occupied', () => {
        // The way to the right ends behind the neighbour, up is shorter.
        const neighbour = rect(420, 0, 500, 300);
        expect(
            findFreePosition(rect(280, 60, 100, 100), [area, neighbour], 40)
        ).toEqual({ x: 280, y: -140 });
    });

    it('always finds a place with the gap to every obstacle', () => {
        let seed = 11;
        const random = (max: number) => {
            seed = (seed * 16807) % 2147483647;
            // Fractions, as dragging on a zoomed canvas gives
            return (seed / 2147483647) * max;
        };
        for (let round = 0; round < 200; round++) {
            const obstacles = Array.from({ length: 40 }, () =>
                rect(
                    random(2000),
                    random(2000),
                    50 + random(600),
                    50 + random(600)
                )
            );
            const start = rect(
                random(2000),
                random(2000),
                224,
                100 + random(500)
            );
            const found = {
                ...start,
                ...findFreePosition(start, obstacles, 40),
            };
            // A hair less than the gap: positions are fractions.
            expect(
                obstacles.some((other) => areCloserThan(found, other, 39.999))
            ).toBe(false);
        }
    });
});
