export interface Bounds {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface ExportLayout {
    /** Output size in CSS pixels (diagram units at zoom 1 plus padding) */
    width: number;
    height: number;
    /** Transform that puts the diagram's top-left corner at the padding */
    x: number;
    y: number;
    pixelRatio: number;
    /** True when the requested scale was lowered to fit canvas limits */
    reducedScale: boolean;
}

// Browsers refuse canvases above ~16k per side or a few hundred megapixels;
// staying well below keeps PNG/JPG export from failing on large diagrams.
export const MAX_CANVAS_SIDE = 16000;
export const MAX_CANVAS_AREA = 64_000_000;
export const EXPORT_PADDING = 40;

export const computeExportLayout = (
    bounds: Bounds,
    scale: number,
    padding: number = EXPORT_PADDING
): ExportLayout => {
    const width = Math.max(1, Math.ceil(bounds.width + padding * 2));
    const height = Math.max(1, Math.ceil(bounds.height + padding * 2));
    const requested = scale > 0 ? scale : 1;
    const maxBySide = MAX_CANVAS_SIDE / Math.max(width, height);
    const maxByArea = Math.sqrt(MAX_CANVAS_AREA / (width * height));
    const pixelRatio = Math.min(requested, maxBySide, maxByArea);

    return {
        width,
        height,
        x: padding - bounds.x,
        y: padding - bounds.y,
        pixelRatio,
        reducedScale: pixelRatio < requested,
    };
};

export const dataUrlToBlob = (dataUrl: string): Blob => {
    const comma = dataUrl.indexOf(',');
    if (!dataUrl.startsWith('data:') || comma < 0) {
        throw new Error('The image could not be encoded.');
    }
    const header = dataUrl.slice(5, comma);
    const payload = dataUrl.slice(comma + 1);
    const mimeType = header.split(';')[0] || 'application/octet-stream';

    if (header.includes(';base64')) {
        const binary = atob(payload);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return new Blob([bytes], { type: mimeType });
    }
    return new Blob([decodeURIComponent(payload)], { type: mimeType });
};
