import { describe, expect, it } from 'vitest';
import {
    colorOptions,
    defaultTableColor,
    isDiagramColor,
    randomColor,
    transparentColor,
    viewColor,
    withoutEarlierColor,
} from '../colors';

describe('diagram colours', () => {
    it('are references to globals.css, not values', () => {
        for (const color of [...colorOptions, viewColor, randomColor()]) {
            expect(color).toMatch(/^var\(--color-tag-[a-z\d-]+\)$/);
        }
    });

    it('replace the colours of older diagram files', () => {
        expect(withoutEarlierColor('#8eb7ff')).toBe(defaultTableColor);
        expect(withoutEarlierColor('#8EB7FF')).toBe(defaultTableColor);
        expect(withoutEarlierColor('#b0b0b0')).toBe(viewColor);
    });

    it('keep a colour that someone chose freely', () => {
        expect(withoutEarlierColor('#123456')).toBe('#123456');
        expect(withoutEarlierColor(defaultTableColor)).toBe(defaultTableColor);
    });

    it.each(['#123', '#123456', '#12345678', 'var(--color-tag-4)'])(
        'accept %s from a file',
        (color) => expect(isDiagramColor(color)).toBe(true)
    );

    it.each([
        '',
        'red',
        '#12',
        'url(https://example.com/x.png)',
        'var(--other)',
        'var(--color-tag-1); background: url(x)',
    ])('reject %j from a file', (color) =>
        expect(isDiagramColor(color)).toBe(false)
    );

    it('can be made see-through', () => {
        expect(transparentColor('var(--color-tag-1)', 20)).toBe(
            'color-mix(in srgb, var(--color-tag-1) 20%, transparent)'
        );
    });
});
