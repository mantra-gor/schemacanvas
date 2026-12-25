export interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** True when the rectangles overlap or lie closer together than `gap`. */
export const areCloserThan = (a: Rect, b: Rect, gap: number): boolean =>
    a.x < b.x + b.width + gap &&
    b.x < a.x + a.width + gap &&
    a.y < b.y + b.height + gap &&
    b.y < a.y + a.height + gap;

/** The smallest rectangle around all of `rects`. */
export const getBoundingRect = (rects: readonly Rect[]): Rect | null => {
    if (rects.length === 0) return null;

    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const rect of rects) {
        left = Math.min(left, rect.x);
        top = Math.min(top, rect.y);
        right = Math.max(right, rect.x + rect.width);
        bottom = Math.max(bottom, rect.y + rect.height);
    }
    return { x: left, y: top, width: right - left, height: bottom - top };
};

/**
 * The position with at least `gap` to every obstacle that is reached by
 * moving `rect` as little as possible in one direction: right, left, down
 * or up. There always is one, because obstacles end somewhere.
 */
export const findFreePosition = (
    rect: Rect,
    obstacles: readonly Rect[],
    gap: number
): { x: number; y: number } => {
    const slide = (pass: (moved: Rect, obstacle: Rect) => Rect): Rect => {
        let moved = rect;
        // An obstacle that was passed cannot be in the way again.
        const ahead = new Set(obstacles);
        for (;;) {
            let hit: Rect | undefined;
            for (const obstacle of ahead) {
                if (areCloserThan(moved, obstacle, gap)) {
                    hit = obstacle;
                    break;
                }
            }
            if (!hit) return moved;
            ahead.delete(hit);
            moved = pass(moved, hit);
        }
    };

    const candidates = [
        slide((moved, hit) => ({ ...moved, x: hit.x + hit.width + gap })),
        slide((moved, hit) => ({ ...moved, x: hit.x - gap - moved.width })),
        slide((moved, hit) => ({ ...moved, y: hit.y + hit.height + gap })),
        slide((moved, hit) => ({ ...moved, y: hit.y - gap - moved.height })),
    ];
    const distance = (moved: Rect) =>
        Math.abs(moved.x - rect.x) + Math.abs(moved.y - rect.y);
    const nearest = candidates.reduce((best, candidate) =>
        distance(candidate) < distance(best) ? candidate : best
    );
    return { x: nearest.x, y: nearest.y };
};
