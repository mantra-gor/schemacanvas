/**
 * The colours of tables, areas and notes.
 *
 * A diagram stores the name of a colour ("var(--color-tag-1)"), not its value.
 * The values are in globals.css (--color-tag-*), so a change there also
 * recolours the diagrams that exist already.
 */
const tag = (name: string) => `var(--color-tag-${name})`;

export const colorOptions = [
    tag('1'),
    tag('2'),
    tag('3'),
    tag('4'),
    tag('5'),
    tag('6'),
    tag('7'),
    tag('8'),
    tag('9'),
    tag('10'),
    tag('11'),
    tag('12'),
];

export const viewColor = tag('view');
export const materializedViewColor = tag('materialized-view');
export const defaultTableColor = tag('1');
export const defaultAreaColor = tag('3');
export const defaultNoteColor = tag('2');

const areaColors = colorOptions.slice(0, 6);

/** A strong colour, for something that is drawn as a frame. */
export const randomColor = () =>
    areaColors[Math.floor(Math.random() * areaColors.length)];

/**
 * Fixed colour values in older diagram files, and the colour that takes their
 * place.
 */
const EARLIER_COLORS: Record<string, string> = {
    '#ff6363': tag('4'),
    '#ff6b8a': tag('10'),
    '#c05dcf': tag('9'),
    '#b067e9': tag('3'),
    '#8a61f5': tag('6'),
    '#7175fa': tag('5'),
    '#8eb7ff': tag('1'),
    '#42e0c0': tag('7'),
    '#4dee8a': tag('11'),
    '#9ef07a': tag('12'),
    '#ffe374': tag('2'),
    '#ff9f74': tag('8'),
    '#b0b0b0': viewColor,
    '#7d7d7d': materializedViewColor,
};

export const withoutEarlierColor = (color: string): string =>
    EARLIER_COLORS[color.toLowerCase()] ?? color;

const HEX_COLOR = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i;
const TAG_COLOR = /^var\(--color-tag-[a-z\d-]+\)$/;

/** Whether a colour from a file is safe to use as a CSS value. */
export const isDiagramColor = (color: string): boolean =>
    HEX_COLOR.test(color) || TAG_COLOR.test(color);

/** The same colour, but see-through: 0 is invisible, 100 is the full colour. */
export const transparentColor = (color: string, percent: number): string =>
    `color-mix(in srgb, ${color} ${percent}%, transparent)`;
