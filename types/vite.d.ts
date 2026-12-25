import type { Plugin } from 'vite';
import type { SchemaCanvasOptions } from './index.js';

/** Vite plugin. It is active in the development server only. */
export declare const schemaCanvas: (options?: SchemaCanvasOptions) => Plugin;
export default schemaCanvas;
