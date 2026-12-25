/**
 * html-to-image inlines the full computed style on every element, which makes
 * large SVG exports huge (150 tables ~ 72 MB, #1083). Almost all of those
 * style strings are duplicates, so each unique one is hoisted into a single
 * CSS rule keyed by a `data-s` attribute.
 *
 * Inside the exported SVG no page stylesheets apply (html-to-image only
 * relies on inline styles plus its own pseudo-element rules), so moving a
 * style from inline to an attribute selector does not change the cascade:
 * each element matches exactly one of our rules.
 *
 * Custom properties (`--name: value`) are dropped first. Computed values of
 * every other property already have their `var()` references resolved, so
 * the variables do nothing in the image, yet the page defines over a
 * thousand of them (mostly Monaco's), copied onto every element.
 */
export const dedupeSvgInlineStyles = (svg: string): string => {
    const keyByStyle = new Map<string, string>();

    const replaceStyle = (_match: string, raw: string) => {
        const style = withoutCustomProperties(unescapeXmlAttr(raw));
        let key = keyByStyle.get(style);
        if (!key) {
            key = keyByStyle.size.toString(36);
            keyByStyle.set(style, key);
        }
        return ` data-s="${key}"`;
    };
    // Only inside tags: a note or a name can contain ` style="..."` as well,
    // but `<` and `>` are escaped everywhere except around tags.
    const body = svg.replace(/<[^<>]*>/g, (tag) =>
        tag.replace(/ style="([^"]*)"/, replaceStyle)
    );

    if (keyByStyle.size === 0) return svg;

    const rules: string[] = [];
    keyByStyle.forEach((key, style) => {
        rules.push(`[data-s="${key}"]{${style}}`);
    });
    // XML-escape the CSS (instead of CDATA, which some parsers mishandle)
    const css = rules
        .join('')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const styleTag = `<style>${css}</style>`;

    return body.replace(/<svg\b[^>]*>/, (open) => open + styleTag);
};

/** Same as {@link dedupeSvgInlineStyles} but for an SVG data URL. */
export const dedupeSvgDataUrlStyles = (dataUrl: string): string => {
    const comma = dataUrl.indexOf(',');
    const header = dataUrl.slice(0, comma);
    if (
        comma < 0 ||
        !header.startsWith('data:image/svg+xml') ||
        header.includes(';base64')
    ) {
        return dataUrl;
    }
    const svg = decodeURIComponent(dataUrl.slice(comma + 1));
    return `${header},${encodeURIComponent(dedupeSvgInlineStyles(svg))}`;
};

const unescapeXmlAttr = (value: string): string =>
    value
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');

/**
 * Removes `--name: value;` declarations from a style string. Splits only on
 * semicolons outside quotes and brackets, since values such as
 * `url("data:image/svg+xml;utf8,...")` contain them.
 */
export const withoutCustomProperties = (style: string): string => {
    if (!style.includes('--')) return style;
    const kept: string[] = [];
    let start = 0;
    let depth = 0;
    let quote = '';
    const flush = (end: number) => {
        const declaration = style.slice(start, end).trim();
        if (declaration && !declaration.startsWith('--')) {
            kept.push(declaration);
        }
        start = end + 1;
    };
    for (let i = 0; i < style.length; i++) {
        const char = style[i];
        if (quote) {
            if (char === '\\') i++;
            else if (char === quote) quote = '';
        } else if (char === '"' || char === "'") quote = char;
        else if (char === '(') depth++;
        else if (char === ')') depth = Math.max(0, depth - 1);
        else if (char === ';' && depth === 0) flush(i);
    }
    flush(style.length);
    return kept.map((declaration) => `${declaration};`).join(' ');
};
