import React, { useCallback } from 'react';
import type { ExportImageContext, ImageType } from './export-image-context';
import { exportImageContext } from './export-image-context';
import { toJpeg, toPng, toSvg } from 'html-to-image';
import type { Node } from '@xyflow/react';
import {
    getNodesBounds,
    getViewportForBounds,
    useReactFlow,
} from '@xyflow/react';
import { useDiagram } from '@/hooks/use-diagram';
import { useFullScreenLoader } from '@/hooks/use-full-screen-spinner';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/components/toast/use-toast';
import { dedupeSvgDataUrlStyles } from './dedupe-svg-styles';
import type { Bounds, ExportLayout } from './export-layout';
import { getEmbeddedFonts } from './embedded-fonts';
import { resolveCssColor, themeColor } from '@/lib/theme/theme-color';
import {
    fineGridColor,
    GRID_STEP,
    STRONG_GRID_STEP,
} from '@/pages/editor-page/canvas/paper-grid';
import {
    computeExportLayout,
    dataUrlToBlob,
    EXPORT_PADDING,
} from './export-layout';

// Above this many tables a full-diagram export can take several seconds
const LARGE_DIAGRAM_TABLE_COUNT = 100;
const SVG_NS = 'http://www.w3.org/2000/svg';
const imageCreators: Record<ImageType, typeof toPng> = {
    jpeg: toJpeg,
    png: toPng,
    svg: toSvg,
};

const nextFrame = () =>
    new Promise((resolve) =>
        requestAnimationFrame(() => setTimeout(resolve, 50))
    );

const isExportedNode = (node: Node) =>
    !node.hidden &&
    node.type !== 'temp-cursor' &&
    node.type !== 'create-relationship';

/**
 * The clone that is drawn has no stylesheet, so the lines get their computed
 * colours for the time of the capture. Returns a function that undoes it.
 */
const inlineLineStyles = (root: ParentNode): (() => void) => {
    const restores: (() => void)[] = [];
    root.querySelectorAll<SVGElement>('.react-flow__edge path').forEach(
        (element) => {
            const computed = window.getComputedStyle(element);
            const { fill, stroke, strokeWidth, strokeDasharray } =
                element.style;
            restores.push(() =>
                Object.assign(element.style, {
                    fill,
                    stroke,
                    strokeWidth,
                    strokeDasharray,
                })
            );
            Object.assign(element.style, {
                fill: computed.fill,
                stroke: computed.stroke,
                strokeWidth: computed.strokeWidth,
                strokeDasharray: computed.strokeDasharray,
            });
        }
    );
    return () => restores.forEach((restore) => restore());
};

/** The lines of the paper, inside the viewport so that they fit the diagram. */
const createGridLayer = (bounds: Bounds, padding: number): SVGSVGElement => {
    const create = (name: string, attributes: Record<string, unknown>) => {
        const element = document.createElementNS(SVG_NS, name);
        for (const [key, value] of Object.entries(attributes)) {
            element.setAttribute(key, String(value));
        }
        return element;
    };
    const svg = create('svg', {}) as SVGSVGElement;
    svg.style.cssText =
        'position:absolute;top:0;left:0;width:1px;height:1px;overflow:visible;z-index:-50;pointer-events:none';

    for (const [id, step, color] of [
        ['export-fine-grid', GRID_STEP, resolveCssColor(fineGridColor)],
        ['export-strong-grid', STRONG_GRID_STEP, themeColor('canvas-grid')],
    ] as const) {
        const pattern = create('pattern', {
            id,
            width: step,
            height: step,
            patternUnits: 'userSpaceOnUse',
        });
        pattern.appendChild(
            create('path', {
                d: `M${step} 0H0V${step}`,
                fill: 'none',
                stroke: color,
                'stroke-width': 1,
            })
        );
        svg.appendChild(pattern);
        svg.appendChild(
            create('rect', {
                x: bounds.x - padding,
                y: bounds.y - padding,
                width: bounds.width + padding * 2,
                height: bounds.height + padding * 2,
                fill: `url(#${id})`,
            })
        );
    }
    return svg;
};

export const ExportImageProvider: React.FC<React.PropsWithChildren> = ({
    children,
}) => {
    const { hideLoader, showLoader } = useFullScreenLoader();
    const { setNodes, getViewport, getNodes, setViewport } = useReactFlow();
    const { t } = useTranslation();
    const { toast } = useToast();
    const { diagramName } = useDiagram();

    const downloadImage = useCallback(
        (dataUrl: string, type: ImageType) => {
            const url = URL.createObjectURL(dataUrlToBlob(dataUrl));
            const anchor = document.createElement('a');
            anchor.download = `${diagramName.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'diagram'}.${type === 'jpeg' ? 'jpg' : type}`;
            anchor.href = url;
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            // Revoking synchronously cancels the download in Safari
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        },
        [diagramName]
    );

    const exportImage: ExportImageContext['exportImage'] = useCallback(
        async (type, { includePatternBG, transparent, scale }) => {
            const container = document.querySelector('.react-flow');
            const viewportElement = document.querySelector<HTMLElement>(
                '.react-flow__viewport'
            );
            if (!container || !viewportElement) {
                toast({
                    title: t('export_image_dialog.error_title'),
                    description: t('export_image_dialog.error_no_canvas'),
                    variant: 'destructive',
                });
                return;
            }

            const nodes = getNodes().filter(isExportedNode);
            if (nodes.length === 0) {
                toast({
                    title: t('export_image_dialog.error_title'),
                    description: t('export_image_dialog.error_empty'),
                    variant: 'destructive',
                });
                return;
            }

            showLoader({ animated: false });
            const originalViewport = getViewport();
            let restoreStyles: (() => void) | undefined;
            let layer: SVGSVGElement | undefined;

            try {
                setNodes((current) =>
                    current.map((node) =>
                        node.selected ? { ...node, selected: false } : node
                    )
                );

                if (
                    nodes.filter((node) => node.type === 'table').length >
                    LARGE_DIAGRAM_TABLE_COUNT
                ) {
                    toast({
                        description: t('export_image_dialog.large_svg_warning'),
                    });
                }

                // The canvas only renders nodes inside the viewport, so fit
                // the live viewport to the whole diagram first to put every
                // table, note and area in the DOM.
                const bounds = getNodesBounds(nodes);
                const rect = container.getBoundingClientRect();
                await setViewport(
                    getViewportForBounds(
                        bounds,
                        rect.width,
                        rect.height,
                        0.01,
                        2,
                        0.05
                    )
                );
                await nextFrame();

                const layout: ExportLayout = computeExportLayout(
                    bounds,
                    type === 'svg' ? 1 : scale
                );
                restoreStyles = inlineLineStyles(viewportElement);
                if (includePatternBG) {
                    layer = createGridLayer(bounds, EXPORT_PADDING);
                    viewportElement.insertBefore(
                        layer,
                        viewportElement.firstChild
                    );
                }

                const dataUrl = await imageCreators[type](viewportElement, {
                    backgroundColor: transparent
                        ? undefined
                        : themeColor('canvas'),
                    width: layout.width,
                    height: layout.height,
                    style: {
                        width: `${layout.width}px`,
                        height: `${layout.height}px`,
                        transform: `translate(${layout.x}px, ${layout.y}px) scale(1)`,
                    },
                    quality: 1,
                    pixelRatio: layout.pixelRatio,
                    fontEmbedCSS: await getEmbeddedFonts(),
                });

                downloadImage(
                    type === 'svg' ? dedupeSvgDataUrlStyles(dataUrl) : dataUrl,
                    type
                );

                if (layout.reducedScale) {
                    toast({
                        description: t('export_image_dialog.scale_reduced', {
                            scale: layout.pixelRatio.toFixed(1),
                        }),
                    });
                }
            } catch (error) {
                console.error('Image export failed', error);
                toast({
                    title: t('export_image_dialog.error_title'),
                    description:
                        error instanceof Error && error.message
                            ? error.message
                            : t('export_image_dialog.error_unknown'),
                    variant: 'destructive',
                });
            } finally {
                restoreStyles?.();
                layer?.remove();
                await setViewport(originalViewport);
                hideLoader();
            }
        },
        [
            downloadImage,
            getViewport,
            getNodes,
            setViewport,
            hideLoader,
            setNodes,
            showLoader,
            t,
            toast,
        ]
    );

    return (
        <exportImageContext.Provider value={{ exportImage }}>
            {children}
        </exportImageContext.Provider>
    );
};
