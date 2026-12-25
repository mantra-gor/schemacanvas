// Builds everything that is published into dist/
import { cp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { build as bundle } from 'esbuild';
import { build as buildApp } from 'vite';

await rm('dist', { recursive: true, force: true });
await buildApp({ logLevel: 'warn' });

/** Few requests need server/project, so all of them share one file of it. */
const separateProject = {
    name: 'separate-project',
    setup: ({ onResolve }) =>
        onResolve({ filter: /^\.\/project$/ }, () => ({
            path: './project.cjs',
            external: true,
        })),
};

const common = {
    bundle: true,
    plugins: [separateProject],
    platform: 'node',
    target: 'node20',
    external: ['vite'],
    logLevel: 'info',
};
const entryPoints = ['index', 'vite', 'next'].map(
    (name) => `server/${name}.ts`
);

// APP_DIR (server/handler.ts) is next to the built files
const esmAppDir =
    "import { fileURLToPath as __toPath } from 'node:url';\nconst APP_DIR = __toPath(new URL(/* webpackIgnore: true */ './app', import.meta.url));";
const cjsAppDir =
    "const APP_DIR = require('node:path').join(__dirname, 'app');";

await bundle({
    ...common,
    entryPoints,
    outdir: 'dist',
    format: 'esm',
    banner: { js: esmAppDir },
});
await bundle({
    ...common,
    // `schemacanvas run` loads register.cjs with --require
    entryPoints: [...entryPoints, 'server/register.ts'],
    outdir: 'dist',
    outExtension: { '.js': '.cjs' },
    format: 'cjs',
    banner: { js: cjsAppDir },
});
await bundle({
    ...common,
    entryPoints: ['server/cli.ts'],
    outdir: 'dist',
    format: 'esm',
    banner: { js: `#!/usr/bin/env node\n${esmAppDir}` },
});

await bundle({
    ...common,
    entryPoints: { project: 'server/project/index.ts' },
    outdir: 'dist',
    outExtension: { '.js': '.cjs' },
    format: 'cjs',
});

for (const name of ['index', 'vite', 'next']) {
    await cp(`types/${name}.d.ts`, `dist/${name}.d.ts`);
    // Types for require() have to point to each other, not to those for import
    const types = await readFile(`types/${name}.d.ts`, 'utf8');
    await writeFile(
        `dist/${name}.d.cts`,
        types.replaceAll("'./index.js'", "'./index.cjs'")
    );
}

// People install this package only to draw diagrams, so it has to stay small
const MAX_MEGABYTES = 9;
const sizes = (await readdir('dist', { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => stat(path.join(entry.parentPath, entry.name)));
const megabytes =
    (await Promise.all(sizes)).reduce((sum, { size }) => sum + size, 0) / 1e6;
console.log(`dist/ has ${megabytes.toFixed(1)} MB`);
if (megabytes > MAX_MEGABYTES) {
    throw new Error(`dist/ must not have more than ${MAX_MEGABYTES} MB`);
}
