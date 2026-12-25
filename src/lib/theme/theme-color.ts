/**
 * Reads colours of globals.css for the few places that CSS does not reach:
 * the code editor, the tab icon and exported pictures. Everything else uses
 * the Tailwind classes ("bg-canvas") or `var(--color-canvas)`.
 */

const toHex = (channel: number) => channel.toString(16).padStart(2, '0');

/** Any CSS colour as #rrggbb, or #rrggbbaa if it is see-through. */
export const cssColorToHex = (color: string): string => {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return color;
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
    const hex = `#${toHex(red)}${toHex(green)}${toHex(blue)}`;
    return alpha === 255 ? hex : `${hex}${toHex(alpha)}`;
};

/**
 * What a CSS value such as `var(--color-tag-1)` stands for right now, as hex.
 */
export const resolveCssColor = (value: string): string => {
    const probe = document.createElement('span');
    probe.style.color = value;
    probe.style.display = 'none';
    document.documentElement.appendChild(probe);
    const resolved = window.getComputedStyle(probe).color;
    probe.remove();
    return cssColorToHex(resolved || value);
};

/** The colour `--color-<name>` of globals.css in the current theme, as hex. */
export const themeColor = (name: string): string =>
    resolveCssColor(`var(--color-${name})`);
