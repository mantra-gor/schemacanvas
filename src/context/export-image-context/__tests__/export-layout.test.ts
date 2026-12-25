import { describe, expect, it } from 'vitest';
import {
    computeExportLayout,
    dataUrlToBlob,
    MAX_CANVAS_AREA,
    MAX_CANVAS_SIDE,
} from '../export-layout';

describe('computeExportLayout', () => {
    it('covers the whole diagram, including negative positions, at the requested scale', () => {
        const layout = computeExportLayout(
            { x: -500, y: 120, width: 2000, height: 900 },
            2
        );
        expect(layout).toEqual({
            width: 2080,
            height: 980,
            x: 540,
            y: -80,
            pixelRatio: 2,
            reducedScale: false,
        });
    });

    it('lowers the pixel ratio for diagrams too large for a canvas', () => {
        const layout = computeExportLayout(
            { x: 0, y: 0, width: 30000, height: 4000 },
            4
        );
        expect(layout.reducedScale).toBe(true);
        expect(layout.width * layout.pixelRatio).toBeLessThanOrEqual(
            MAX_CANVAS_SIDE
        );
        expect(
            layout.width * layout.height * layout.pixelRatio * layout.pixelRatio
        ).toBeLessThanOrEqual(MAX_CANVAS_AREA + 1);
    });
});

describe('dataUrlToBlob', () => {
    it('decodes base64 and percent-encoded data URLs', async () => {
        const png = dataUrlToBlob('data:image/png;base64,iVBORw0KGgo=');
        expect(png.type).toBe('image/png');
        expect(png.size).toBe(8);

        const svg = dataUrlToBlob(
            `data:image/svg+xml;charset=utf-8,${encodeURIComponent('<svg>é</svg>')}`
        );
        expect(svg.type).toBe('image/svg+xml');
        expect(await svg.text()).toBe('<svg>é</svg>');
    });

    it('rejects anything that is not a data URL', () => {
        expect(() => dataUrlToBlob('blob:abc')).toThrow();
    });
});
