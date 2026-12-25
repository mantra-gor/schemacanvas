import { afterEach, describe, expect, it, vi } from 'vitest';
import { updateBrowserColors } from '../browser-colors';

vi.mock('../theme-color', () => ({
    themeColor: (name: string) => `<${name}>`,
}));

describe('updateBrowserColors', () => {
    afterEach(() => {
        document.head.innerHTML = '';
    });

    it('draws the tab icon in the colours of the logo', () => {
        document.head.innerHTML =
            '<link rel="icon" href="/favicon.svg"><meta name="theme-color" content="">';
        updateBrowserColors();

        const icon = document.querySelector<HTMLLinkElement>('link')!;
        const svg = decodeURIComponent(icon.href);
        expect(svg).toContain('data:image/svg+xml');
        expect(svg).toContain('fill="<logo>"');
        expect(svg).toContain('fill="<logo-accent>"');
        expect(document.querySelector('meta')!.content).toBe('<topbar>');
    });

    it('does nothing on a page without an icon', () => {
        expect(updateBrowserColors).not.toThrow();
    });
});
