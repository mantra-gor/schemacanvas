/**
 * Where the editor is on the site, such as "/schemadesign". The server writes
 * it into the page (server/handler.ts); it is empty at the root of a site.
 */
export const APP_ROUTE =
    document.querySelector<HTMLMetaElement>('meta[name="schemacanvas-route"]')
        ?.content ?? '';
