import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
    plugins: [react()],
    test: {
        globals: true,
        environment: 'happy-dom',
        setupFiles: './src/test/setup.ts',
        // Browser tests, run by Playwright: npm run test:e2e
        exclude: [...configDefaults.exclude, 'e2e/**'],
        // Some tests start PostgreSQL (PGlite), which takes a few seconds
        // when many test files run at the same time
        testTimeout: 30_000,
        hookTimeout: 30_000,
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
        },
    },
});
