// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { connect, disconnect, type Scripts } from '../scripts';

/** The name of the script that was changed, and what it is now */
const connected = (scripts: Scripts) => {
    const result = connect(scripts);
    return result.kind === 'connected'
        ? `${result.script}: ${result.scripts[result.script]}`
        : result.kind;
};

describe('connect', () => {
    it.each([
        ['vite', 'schemacanvas run vite'],
        ['vite dev --port 3000', 'schemacanvas run vite dev --port 3000'],
        ['next dev --turbopack', 'schemacanvas run next dev --turbopack'],
        ['nuxt dev', 'schemacanvas run nuxt dev'],
        ['astro dev', 'schemacanvas run astro dev'],
        ['react-router dev', 'schemacanvas run react-router dev'],
        ['node --watch server.js', 'schemacanvas run node --watch server.js'],
        ['nodemon src/index.js', 'schemacanvas run nodemon src/index.js'],
        ['tsx watch src/index.ts', 'schemacanvas run tsx watch src/index.ts'],
        [
            './node_modules/.bin/vite',
            'schemacanvas run ./node_modules/.bin/vite',
        ],
        [
            'NODE_ENV=development A="b c" vite',
            'NODE_ENV=development A="b c" schemacanvas run vite',
        ],
        ['cross-env A=1 next dev', 'schemacanvas run cross-env A=1 next dev'],
        [
            'dotenv -e .env.local -- next dev',
            'schemacanvas run dotenv -e .env.local -- next dev',
        ],
        [
            'prisma generate && next dev',
            'prisma generate && schemacanvas run next dev',
        ],
        [
            'tsc && node dist/main.js | pino-pretty',
            'tsc && schemacanvas run node dist/main.js | pino-pretty',
        ],
        [
            'concurrently "vite" "node api.js"',
            'schemacanvas run concurrently "vite" "node api.js"',
        ],
    ])('puts itself in front of the server in "%s"', (dev, expected) => {
        expect(connected({ build: 'x', dev })).toBe(`dev: ${expected}`);
    });

    it('finds the script that is for development', () => {
        const start = 'node dist/main';
        expect(connected({ start, 'start:dev': 'nest start --watch' })).toBe(
            'start:dev: schemacanvas run nest start --watch'
        );
        expect(connected({ start: 'ng serve' })).toBe(
            'start: schemacanvas run ng serve'
        );
        expect(connected({ start: 'react-scripts start' })).toBe(
            'start: schemacanvas run react-scripts start'
        );
        expect(connected({ serve: 'vue-cli-service serve' })).toBe(
            'serve: schemacanvas run vue-cli-service serve'
        );
        expect(connected({ web: 'vite', test: 'vitest' })).toBe(
            'web: schemacanvas run vite'
        );
    });

    it('follows a script that runs another one', () => {
        expect(connected({ dev: 'npm run web', web: 'vite' })).toBe(
            'dev: schemacanvas run npm run web'
        );
        expect(connected({ dev: 'npm run web', web: 'wrangler dev' })).toBe(
            'separate'
        );
        expect(connected({ dev: 'npm run dev' })).toBe('separate');
    });

    it('leaves a script alone that may run in production', () => {
        const scripts = { start: 'node server.js' };
        expect(connect(scripts)).toEqual({
            kind: 'connected',
            script: 'dev',
            scripts: { ...scripts, dev: 'schemacanvas run node server.js' },
        });
    });

    it.each([
        ['wrangler dev'],
        ['bun --hot src/index.ts'],
        ['deno task start'],
        ['php artisan serve'],
        ['tsc --watch'],
        ['vite build --watch'],
    ])('gives the editor its own server next to "%s"', (dev) => {
        const scripts = { dev, 'docs:dev': 'vitepress dev' };
        expect(connect(scripts)).toEqual({
            kind: 'separate',
            script: 'schemadesign',
            scripts: { ...scripts, schemadesign: 'schemacanvas' },
        });
    });

    it('works without any script', () => {
        expect(connected({})).toBe('separate');
    });

    it.each([
        ['turbo run dev'],
        ['nx run-many -t serve'],
        ['pnpm --filter web dev'],
        ['pnpm -r --parallel dev'],
        ['npm run dev --workspace=web'],
    ])('does not choose an app for "%s"', (dev) => {
        expect(connected({ dev })).toBe('workspace');
    });

    it('changes nothing the second time', () => {
        for (const dev of ['vite', 'wrangler dev']) {
            const first = connect({ dev });
            if (first.kind === 'workspace') throw new Error();
            expect(connect(first.scripts)).toEqual(first);
        }
    });
});

it('disconnect takes back what connect did', () => {
    const all: Scripts[] = [
        { dev: 'A=1 vite', build: 'vite build' },
        { start: 'node server.js' },
        { dev: 'wrangler dev' },
        { dev: 'tsc && node dist/main.js', start: 'node dist/main.js' },
        {},
    ];
    for (const scripts of all) {
        const connection = connect(scripts);
        if (connection.kind === 'workspace') throw new Error();
        expect(connection.scripts).not.toEqual(scripts);
        expect(disconnect(connection.scripts)).toEqual(scripts);
    }
});
