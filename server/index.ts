import type { SchemaCanvasConfig, SchemaCanvasOptions } from './config';
import { createHandler } from './handler';
import { toMiddleware } from './node';

export const defineConfig = (config: SchemaCanvasConfig) => config;

export const schemaCanvas = (options?: SchemaCanvasOptions) =>
    toMiddleware(createHandler(options));
