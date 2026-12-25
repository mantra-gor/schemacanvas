import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import { bundledLicenses } from './scripts/bundled-licenses';
import { createHandler } from './server/handler';
import { toMiddleware } from './server/node';

/** The API for `npm run dev`, where Vite itself serves the editor */
const apiMiddleware = toMiddleware(
    createHandler({ route: '/', dir: './dev-diagrams' })
);

// https://vitejs.dev/config/
export default defineConfig(({ command }) => ({
    // The editor does not know its address when it is built. The server puts
    // it in (server/handler.ts).
    base: command === 'build' ? './' : '/',
    plugins: [
        react(),
        tailwindcss(),
        bundledLicenses('THIRD_PARTY_LICENSES.txt', [
            '@fontsource-variable/geist',
            '@fontsource-variable/geist-mono',
            'tailwindcss',
            'tw-animate-css',
        ]),
        {
            name: 'dev-api',
            apply: 'serve',
            configureServer(server) {
                server.middlewares.use((request, response, next) =>
                    request.url?.startsWith('/api/')
                        ? apiMiddleware(request, response, next)
                        : next()
                );
            },
        },
    ],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
        },
    },
    build: {
        outDir: 'dist/app',
        rollupOptions: {
            output: {
                manualChunks: (id) => {
                    // Helpers and libraries that light code also needs must
                    // not end up inside a heavy chunk: whatever imports them
                    // would then download that chunk too.
                    if (id.includes('commonjsHelpers')) return 'cjs-helpers';
                    if (/node_modules\/lodash\//.test(id)) return 'lodash';
                },
            },
        },
    },
}));
