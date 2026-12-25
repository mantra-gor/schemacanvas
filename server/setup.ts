import { existsSync } from 'node:fs';
import { readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { findConfigFile } from './config';
import { start } from './run';
import { connect, disconnect, type Scripts } from './scripts';

export const PACKAGE = '@mantra-gor/schemacanvas';

interface PackageJson {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
    scripts?: Scripts;
    nodemonConfig?: { ignore?: string[] };
    packageManager?: string;
}

const CONFIG_FILE = 'schemacanvas.config.mjs';
export const CONFIG = `// Settings of SchemaCanvas. You only need this file to change one of them.
// Restart your development server after a change.
import { defineConfig } from '${PACKAGE}';

export default defineConfig({
    // Where the editor opens, on the address of your app
    route: '/schemadesign',

    // The folder for your diagrams, one file each. Commit it with your code.
    dir: './schemadesign',

    // Names besides localhost that may open the editor, such as 'my-app.test'
    allowedHosts: [],
});
`;

/** From the most specific to the most general, for the message only */
const FRAMEWORKS: [dependency: string, name: string][] = [
    ['next', 'Next.js'],
    ['nuxt', 'Nuxt'],
    ['@tanstack/react-start', 'TanStack Start'],
    ['@tanstack/solid-start', 'TanStack Start'],
    ['@solidjs/start', 'SolidStart'],
    ['@sveltejs/kit', 'SvelteKit'],
    ['astro', 'Astro'],
    ['@react-router/dev', 'React Router'],
    ['@remix-run/dev', 'Remix'],
    ['@angular/core', 'Angular'],
    ['@nestjs/core', 'NestJS'],
    ['gatsby', 'Gatsby'],
    ['laravel-vite-plugin', 'Laravel'],
    ['vue', 'Vue'],
    ['svelte', 'Svelte'],
    ['preact', 'Preact'],
    ['solid-js', 'Solid'],
    ['react', 'React'],
    ['fastify', 'Fastify'],
    ['hono', 'Hono'],
    ['koa', 'Koa'],
    ['express', 'Express'],
    ['vite', 'Vite'],
];

const LOCK_FILES: [file: string, manager: string][] = [
    ['pnpm-lock.yaml', 'pnpm'],
    ['yarn.lock', 'yarn'],
    ['bun.lock', 'bun'],
    ['bun.lockb', 'bun'],
    ['package-lock.json', 'npm'],
];

/** The package manager of the project, whose lock file may be further up */
export const packageManagerOf = (
    root: string,
    { packageManager = '' }: PackageJson
): string => {
    const named = /^(npm|pnpm|yarn|bun)@/.exec(packageManager);
    if (named) {
        return named[1];
    }
    for (let folder = root; ; folder = path.dirname(folder)) {
        const found = LOCK_FILES.find(([file]) =>
            existsSync(path.join(folder, file))
        );
        if (found) {
            return found[1];
        }
        if (
            existsSync(path.join(folder, '.git')) ||
            folder === path.dirname(folder)
        ) {
            // "pnpm dlx" and the like tell what the user works with
            const agent = /^(npm|pnpm|yarn|bun)\//.exec(
                process.env.npm_config_user_agent ?? ''
            );
            return agent?.[1] ?? 'npm';
        }
    }
};

const runToEnd = (command: string[]) =>
    new Promise<boolean>((resolve) => {
        start(command)
            .on('error', () => resolve(false))
            .on('exit', (code) => resolve(code === 0));
    });

/** Changes a JSON file and keeps its indentation and line ends */
const changeJson = async <T>(file: string, change: (content: T) => T) => {
    const before = await readFile(file, 'utf8');
    const indentation = /^[ \t]+/m.exec(before)?.[0] ?? 2;
    const after = JSON.stringify(
        change(JSON.parse(before.replace(/^\uFEFF/, ''))),
        null,
        indentation
    );
    const text = /\n$/.test(before) ? `${after}\n` : after;
    await writeFile(
        file,
        before.includes('\r\n') ? text.replaceAll('\n', '\r\n') : text
    );
};

const DIAGRAM_FILES = '*.schema.json';

/** nodemon would restart the server each time that a diagram is saved */
const setNodemonIgnore = async (root: string, isIgnored: boolean) => {
    const change = <T extends { ignore?: string[] }>(settings: T): T => {
        const { ignore, ...others } = settings;
        const rest = [ignore ?? []]
            .flat()
            .filter((pattern) => pattern !== DIAGRAM_FILES);
        const all = isIgnored ? [...rest, DIAGRAM_FILES] : rest;
        return (all.length > 0 ? { ...settings, ignore: all } : others) as T;
    };
    const own = path.join(root, 'nodemon.json');
    if (existsSync(own)) {
        await changeJson<{ ignore?: string[] }>(own, change);
        return;
    }
    await changeJson<PackageJson>(path.join(root, 'package.json'), (json) => {
        const { nodemonConfig = {}, ...others } = json;
        const changed = change(nodemonConfig);
        return Object.keys(changed).length > 0
            ? { ...json, nodemonConfig: changed }
            : others;
    });
};

const readPackage = async (root: string): Promise<PackageJson | undefined> => {
    try {
        const text = await readFile(path.join(root, 'package.json'), 'utf8');
        return JSON.parse(text.replace(/^\uFEFF/, ''));
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
            return undefined;
        }
        throw new Error(`package.json: ${(error as Error).message}`);
    }
};

const isInstalled = ({ dependencies, devDependencies }: PackageJson) =>
    PACKAGE in { ...dependencies, ...devDependencies };

/** Adds the editor to the project. Resolves with whether that worked. */
export const init = async (root = process.cwd()): Promise<boolean> => {
    const json = await readPackage(root);
    if (!json) {
        console.log(`There is no package.json here, so there is nothing to set up.
If your app has one in another folder, run this command there. If not, this opens the editor:

  npx ${PACKAGE}`);
        return false;
    }
    const connection = connect(json.scripts ?? {});
    if (connection.kind === 'workspace') {
        console.log(`This folder starts several apps. Run the command again in the folder of the app that you design the database for, for example:

  cd apps/web
  npx ${PACKAGE} init`);
        return false;
    }

    const manager = packageManagerOf(root, json);
    if (!isInstalled(json)) {
        const add = manager === 'npm' ? 'install' : 'add';
        const command = [
            manager,
            add,
            manager === 'npm' || manager === 'pnpm' ? '--save-dev' : '--dev',
            PACKAGE,
        ];
        if (!(await runToEnd(command))) {
            console.error(
                `\nThe package could not be installed, so nothing else was changed. This command failed:\n\n  ${command.join(' ')}`
            );
            return false;
        }
    }

    const { kind, script, scripts } = connection;
    if (JSON.stringify(scripts) !== JSON.stringify(json.scripts)) {
        await changeJson<PackageJson>(
            path.join(root, 'package.json'),
            (current) => ({ ...current, scripts })
        );
    }
    if (/\bnodemon\b/.test(JSON.stringify(scripts))) {
        await setNodemonIgnore(root, true);
    }
    const isNewConfig = !findConfigFile(root);
    if (isNewConfig) {
        await writeFile(path.join(root, CONFIG_FILE), CONFIG);
    }

    const all = { ...json.dependencies, ...json.devDependencies };
    const framework = FRAMEWORKS.find(([dependency]) => dependency in all);
    console.log(`
SchemaCanvas is ready${framework ? ` for ${framework[1]}` : ''}.

  ${manager} run ${script}

${
    kind === 'connected'
        ? 'This starts your app as before and prints the address of the editor.'
        : 'This starts the editor and prints its address.'
}${
        isNewConfig
            ? `\nTo change that address or the folder of your diagrams, edit ${CONFIG_FILE}.`
            : ''
    }`);
    return true;
};

/** Takes back what init() did. The diagrams stay. */
export const remove = async (root = process.cwd()): Promise<boolean> => {
    const json = await readPackage(root);
    if (!json) {
        console.log('There is no package.json in this folder.');
        return false;
    }
    if (json.scripts) {
        await changeJson<PackageJson>(
            path.join(root, 'package.json'),
            (current) => ({
                ...current,
                scripts: disconnect(current.scripts ?? {}),
            })
        );
    }
    if (/\bnodemon\b/.test(JSON.stringify(json.scripts ?? {}))) {
        await setNodemonIgnore(root, false);
    }
    const config = path.join(root, CONFIG_FILE);
    if (existsSync(config) && (await readFile(config, 'utf8')) === CONFIG) {
        await rm(config);
    }
    if (isInstalled(json)) {
        const manager = packageManagerOf(root, json);
        const command = [
            manager,
            manager === 'npm' ? 'uninstall' : 'remove',
            PACKAGE,
        ];
        if (!(await runToEnd(command))) {
            console.error(`\nThis command failed: ${command.join(' ')}`);
            return false;
        }
    }
    const left = findConfigFile(root);
    console.log(
        `\nSchemaCanvas is removed. Your diagrams are still there${
            left ? `, and so is ${path.basename(left)}` : ''
        }.`
    );
    return true;
};
