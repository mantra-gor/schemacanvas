import type { IncomingMessage, ServerResponse } from 'node:http';

export interface SchemaCanvasConfig {
    /**
     * Address of the editor on your development server.
     * @default '/schemadesign'
     */
    route?: string;
    /**
     * Folder for the diagram files, relative to the project folder.
     * @default './schemadesign'
     */
    dir?: string;
    /**
     * Host names besides localhost under which the editor may be opened, such
     * as `my-app.test`. The editor has no sign-in: whoever reaches it can
     * change your diagrams.
     */
    allowedHosts?: string[];
}

export interface SchemaCanvasOptions extends SchemaCanvasConfig {
    /**
     * Folder with `schemacanvas.config.*`.
     * @default process.cwd()
     */
    root?: string;
}

/** Gives `schemacanvas.config.*` types and completion. */
export declare const defineConfig: (
    config: SchemaCanvasConfig
) => SchemaCanvasConfig;

/**
 * Middleware for Express, NestJS, Connect and similar servers. Options win
 * over the config file. It does nothing when NODE_ENV is "production".
 */
export declare const schemaCanvas: (
    options?: SchemaCanvasOptions
) => (
    request: IncomingMessage,
    response: ServerResponse,
    next: (error?: unknown) => void
) => void;
