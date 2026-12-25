// Colours are changed in src/globals.css and nowhere else. These tests fail
// when a colour is written somewhere else, or when a name does not exist.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
    colorOptions,
    defaultAreaColor,
    defaultNoteColor,
    defaultTableColor,
    materializedViewColor,
    viewColor,
} from '@/lib/colors';

const src = path.resolve(__dirname, '..');
const css = readFileSync(path.join(src, 'globals.css'), 'utf8');

const sourceFiles = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !file.includes('__tests__'))
    .map((file) => file.split(path.sep).join('/'));

const linesWith = (
    pattern: RegExp,
    isAllowed: (file: string) => boolean = () => false
) =>
    sourceFiles
        .filter((file) => !isAllowed(file))
        .flatMap((file) =>
            readFileSync(path.join(src, file), 'utf8')
                .split('\n')
                .map((line, index) => ({ line, place: `${file}:${index + 1}` }))
        )
        .filter(({ line }) => pattern.test(line))
        .map(({ line, place }) => `${place} ${line.trim()}`);

const partOf = (start: string, end: string) =>
    css.slice(css.indexOf(start), css.indexOf(end));
const colorNames = (text: string) =>
    [...text.matchAll(/^\s*--color-([a-z\d-]+):/gm)].map(([, name]) => name);

const palette = colorNames(partOf('* 1. PALETTE', '* 2. LIGHT THEME'));
const light = colorNames(partOf('* 2. LIGHT THEME', '* Fonts and corners'));
const dark = colorNames(partOf('* 3. DARK THEME', '* The page'));

describe('colours', () => {
    it('are defined in globals.css', () => {
        expect(palette).toContain('white');
        expect(palette.length).toBeGreaterThan(50);
        expect(light).toContain('primary');
        expect(dark).toContain('background');
    });

    it('are not written as values anywhere else', () => {
        // The table of colours that older diagrams contain
        const isAllowed = (file: string) => file === 'lib/colors.ts';

        expect(
            linesWith(/['"`(\s[]#([\da-f]{3}|[\da-f]{6})\b(?!\d)/i, isAllowed)
        ).toEqual([]);
        expect(
            linesWith(/\b(rgba?|hsla?|oklch|oklab)\(\s*[\d.$]/, isAllowed)
        ).toEqual([]);
    });

    it('are used by their role, not by their palette name', () => {
        const families = new Set(
            palette.map((name) => name.replace(/-\d+$/, ''))
        );
        const utilities =
            'bg|text|border|ring|outline|fill|stroke|from|via|to|divide|shadow|accent|caret|decoration|placeholder';

        expect(
            linesWith(
                new RegExp(
                    `\\b(${utilities})(-[xytrblse])?-(${[...families].join('|')})(-\\d+)?\\b|--color-(${[...families].join('|')})`
                )
            )
        ).toEqual([]);
    });

    it('all exist', () => {
        const known = new Set([...palette, ...light]);
        const used = sourceFiles.flatMap((file) =>
            [
                ...readFileSync(path.join(src, file), 'utf8').matchAll(
                    /var\(--color-([a-z\d-]+)\)|themeColor\('([a-z\d-]+)'\)/g
                ),
            ].map(([, inCss, inScript]) => ({ file, name: inCss ?? inScript }))
        );
        const usedInCss = [...css.matchAll(/var\(--color-([a-z\d-]+)\)/g)].map(
            ([, name]) => ({ file: 'globals.css', name })
        );

        expect(
            [...used, ...usedInCss].filter(({ name }) => !known.has(name))
        ).toEqual([]);
    });

    it('have one value per theme', () => {
        for (const names of [palette, light, dark]) {
            expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
        }
    });

    it('of diagrams all exist', () => {
        const stored = [
            ...colorOptions,
            viewColor,
            materializedViewColor,
            defaultTableColor,
            defaultAreaColor,
            defaultNoteColor,
        ].map((color) => color.replace(/^var\(--color-|\)$/g, ''));

        expect(stored.filter((name) => !light.includes(name))).toEqual([]);
    });

    it('have a value in the light theme before the dark theme changes it', () => {
        expect(dark.filter((name) => !light.includes(name))).toEqual([]);
    });
});
