import type { Plugin } from 'vite';
import type { SchemaCanvasOptions } from './config';
import { FILE_ENDING } from './diagram-files';
import { createHandler } from './handler';
import { toMiddleware } from './node';

export const schemaCanvas = (options: SchemaCanvasOptions = {}): Plugin => ({
    name: 'schemacanvas',
    apply: 'serve',
    config: () => ({
        // Saving a diagram must not reload the pages of the app
        server: { watch: { ignored: [`**/*${FILE_ENDING}`] } },
    }),
    async configureServer(server) {
        const handler = createHandler({
            root: server.config.root,
            ...options,
        });
        server.middlewares.use(toMiddleware(handler));

        // A mistake in the config must not stop the app of the user
        const config = await handler.config().catch(() => undefined);
        if (!config) return;

        const printUrls = server.printUrls.bind(server);
        server.printUrls = () => {
            printUrls();
            const [local] = server.resolvedUrls?.local ?? [];
            if (local) {
                server.config.logger.info(
                    `  ➜  SchemaCanvas: ${new URL(config.route || '/', local).href}`
                );
            }
        };
    },
});

export default schemaCanvas;
