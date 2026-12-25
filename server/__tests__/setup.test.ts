// @vitest-environment node
import {
    chmod,
    mkdir,
    mkdtemp,
    readdir,
    readFile,
    rm,
    writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../config';
import { CONFIG, init, PACKAGE, packageManagerOf, remove } from '../setup';

let root: string;
let printed: string[];

const file = (name: string) => path.join(root, name);
const read = (name: string) => readFile(file(name), 'utf8');
const installed = { devDependencies: { [PACKAGE]: '^0.2.0' } };

beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'schemacanvas-setup-'));
    printed = [];
    for (const method of ['log', 'error'] as const) {
        vi.spyOn(console, method).mockImplementation((text) => {
            printed.push(text);
        });
    }
});

afterEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await rm(root, { recursive: true, force: true });
});

/** Package managers that only write down how they were called */
const fakeManagers = async (exitCode = 0) => {
    const bin = file('bin');
    await mkdir(bin);
    for (const name of ['npm', 'pnpm', 'yarn', 'bun']) {
        await writeFile(
            path.join(bin, name),
            `#!/bin/sh\necho "${name} $@" >> "${file('calls')}"\nexit ${exitCode}\n`
        );
        await chmod(path.join(bin, name), 0o755);
    }
    vi.stubEnv('PATH', `${bin}${path.delimiter}${process.env.PATH}`);
};

describe('init', () => {
    it('connects the project, says what to run, and can be taken back', async () => {
        const before = `{\n\t"name": "shop",\n\t"scripts": {\n\t\t"dev": "next dev"\n\t},\n\t"dependencies": {\n\t\t"next": "16"\n\t}\n}\n`;
        await writeFile(file('package.json'), before);
        await fakeManagers();

        expect(await init(root)).toBe(true);
        expect(await read('package.json')).toBe(
            before.replace('next dev', 'schemacanvas run next dev')
        );
        expect(await read('schemacanvas.config.mjs')).toBe(CONFIG);
        expect(printed.join('\n')).toContain('ready for Next.js');
        expect(printed.join('\n')).toContain('npm run dev');

        // The fake npm does not add the package to package.json
        await remove(root);
        expect(await read('package.json')).toBe(before);
        expect(await read('calls')).toBe(`npm install --save-dev ${PACKAGE}\n`);
        expect((await readdir(root)).sort()).toEqual([
            'bin',
            'calls',
            'package.json',
        ]);
    });

    it('changes nothing when it runs again', async () => {
        await writeFile(
            file('package.json'),
            JSON.stringify({ ...installed, scripts: { dev: 'vite' } })
        );
        await init(root);
        const once = await read('package.json');
        await writeFile(file('schemacanvas.config.mjs'), '// mine');
        expect(await init(root)).toBe(true);
        expect(await read('package.json')).toBe(once);
        expect(await read('schemacanvas.config.mjs')).toBe('// mine');

        // A config that somebody has changed is not deleted
        await fakeManagers();
        await remove(root);
        expect(await read('schemacanvas.config.mjs')).toBe('// mine');
        expect(await read('calls')).toBe(`npm uninstall ${PACKAGE}\n`);
    });

    it('changes nothing when the package cannot be installed', async () => {
        const before = '{"scripts":{"dev":"vite"}}';
        await writeFile(file('package.json'), before);
        await fakeManagers(1);
        expect(await init(root)).toBe(false);
        expect(await read('package.json')).toBe(before);
        expect(await readdir(root)).not.toContain('schemacanvas.config.mjs');
        expect(printed.join('\n')).toContain('could not be installed');
    });

    it('explains what to do in a folder that is not one app', async () => {
        expect(await init(root)).toBe(false);
        expect(printed.pop()).toContain(`npx ${PACKAGE}`);

        const before = '{"scripts":{"dev":"turbo dev"}}';
        await writeFile(file('package.json'), before);
        expect(await init(root)).toBe(false);
        expect(printed.pop()).toContain('in the folder of the app');
        expect(await read('package.json')).toBe(before);
    });

    it('says which file is wrong when package.json has a mistake', async () => {
        await writeFile(file('package.json'), '{');
        await expect(init(root)).rejects.toThrow('package.json: ');
    });

    it('keeps nodemon from restarting when a diagram is saved', async () => {
        const json = { ...installed, scripts: { dev: 'nodemon server.js' } };
        await writeFile(file('package.json'), JSON.stringify(json));
        await init(root);
        expect(JSON.parse(await read('package.json')).nodemonConfig).toEqual({
            ignore: ['*.schema.json'],
        });
        await fakeManagers();
        await remove(root);
        expect(JSON.parse(await read('package.json'))).toEqual(json);

        // nodemon does not read package.json when it has its own file
        const own = { watch: ['src'], ignore: ['logs'] };
        await writeFile(file('nodemon.json'), JSON.stringify(own));
        await init(root);
        expect(JSON.parse(await read('nodemon.json'))).toEqual({
            ...own,
            ignore: ['logs', '*.schema.json'],
        });
        expect(JSON.parse(await read('package.json'))).not.toHaveProperty(
            'nodemonConfig'
        );
        await remove(root);
        expect(JSON.parse(await read('nodemon.json'))).toEqual(own);
    });
});

it('the config file that init writes has the default settings', async () => {
    const defaults = await loadConfig({ root });
    // The package itself cannot be imported from this folder
    await writeFile(
        file('schemacanvas.config.mjs'),
        CONFIG.replace(/^import .*$/m, 'const defineConfig = (c) => c;')
    );
    expect(await loadConfig({ root })).toEqual(defaults);
});

it('finds the package manager of the project', async () => {
    const app = file('apps/web');
    await mkdir(app, { recursive: true });
    await mkdir(file('.git'));
    vi.stubEnv('npm_config_user_agent', 'yarn/4.0.0 node/v24');
    expect(packageManagerOf(app, {})).toBe('yarn');
    await writeFile(file('pnpm-lock.yaml'), '');
    expect(packageManagerOf(app, {})).toBe('pnpm');
    await writeFile(path.join(app, 'bun.lock'), '');
    expect(packageManagerOf(app, {})).toBe('bun');
    expect(packageManagerOf(app, { packageManager: 'npm@12.0.0' })).toBe('npm');
});
