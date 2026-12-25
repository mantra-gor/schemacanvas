const readAsDataUrl = (blob: Blob) =>
    new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });

const familyOf = (name: string) => name.replace(/["']/g, '');
const rangeOf = (range: string) => range.replace(/\s/g, '').toUpperCase();

/**
 * The fonts that the page uses right now as CSS that needs no other file.
 * A picture has no access to the fonts of the page it was made from.
 */
export const getEmbeddedFonts = async (): Promise<string> => {
    await document.fonts.ready;
    const loaded = new Set(
        [...document.fonts]
            .filter(({ status }) => status === 'loaded')
            .map(
                ({ family, unicodeRange }) =>
                    `${familyOf(family)} ${rangeOf(unicodeRange)}`
            )
    );
    const rules = [...document.styleSheets].flatMap((sheet) =>
        [...sheet.cssRules].filter(
            (rule): rule is CSSFontFaceRule => rule instanceof CSSFontFaceRule
        )
    );
    const texts = await Promise.all(
        rules.map(async ({ style, parentStyleSheet, cssText }) => {
            const family = familyOf(style.getPropertyValue('font-family'));
            const range = rangeOf(style.getPropertyValue('unicode-range'));
            const url = /url\(["']?([^"')]+)["']?\)/.exec(cssText)?.[1];
            if (!url || !loaded.has(`${family} ${range}`)) return '';

            const base = parentStyleSheet?.href ?? document.baseURI;
            const response = await fetch(new URL(url, base));
            if (!response.ok) return '';
            return cssText.replace(
                url,
                await readAsDataUrl(await response.blob())
            );
        })
    );
    return texts.join('\n');
};
