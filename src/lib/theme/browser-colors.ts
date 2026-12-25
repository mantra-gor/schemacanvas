import { logoShapes } from '@/components/app-logo/logo-mark';
import { themeColor } from './theme-color';

/**
 * Gives the browser itself the colours of globals.css: the logo in the tab,
 * and the bar around the page on phones. The file public/favicon.svg cannot
 * read them, so it is black and white.
 */
export const updateBrowserColors = () => {
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (icon) {
        const shapes = logoShapes({
            tile: themeColor('logo'),
            line: themeColor('primary-foreground'),
            accent: themeColor('logo-accent'),
        });
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${shapes}</svg>`;
        icon.href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    }
    document
        .querySelector<HTMLMetaElement>('meta[name="theme-color"]')
        ?.setAttribute('content', themeColor('topbar'));
};
