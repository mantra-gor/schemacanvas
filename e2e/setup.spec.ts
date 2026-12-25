import { execFileSync, spawn } from 'node:child_process';
import { chmod, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from './support';

const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url));

const freePort = async (): Promise<number> => {
    const probe = createServer();
    await new Promise<void>((resolve) => probe.listen(0, resolve));
    const { port } = probe.address() as AddressInfo;
    await new Promise((resolve) => probe.close(resolve));
    return port;
};

test('init adds the editor to the development server of a project', async ({
    page,
    projectFolder,
}) => {
    test.skip(process.platform === 'win32', 'uses a shell script');
    const file = (name: string) => path.join(projectFolder, name);
    const port = await freePort();
    await writeFile(
        file('server.js'),
        `require('node:http').createServer((request, response) => {
            response.setHeader('Content-Type', 'text/html');
            response.end('<title>App</title>' + request.url);
        }).listen(${port});`
    );
    await writeFile(
        file('package.json'),
        JSON.stringify({
            scripts: { dev: 'node server.js' },
            devDependencies: { '@mantra-gor/schemacanvas': '*' },
        })
    );
    // As npm installs it
    const bin = file('node_modules/.bin/schemacanvas');
    await mkdir(path.dirname(bin), { recursive: true });
    await writeFile(bin, `#!/bin/sh\nexec node "${cli}" "$@"\n`);
    await chmod(bin, 0o755);
    const scope = file('node_modules/@mantra-gor/schemacanvas');
    await mkdir(scope, { recursive: true });
    await writeFile(
        path.join(scope, 'index.js'),
        'exports.defineConfig = (c) => c;'
    );

    execFileSync(bin, ['init'], { cwd: projectFolder });
    const running = spawn('npm', ['run', 'dev'], {
        cwd: projectFolder,
        detached: true,
    });
    let output = '';
    running.stdout.on('data', (text) => (output += text));
    running.stderr.on('data', (text) => (output += text));
    try {
        const link = `http://localhost:${port}/schemadesign`;
        await expect.poll(() => output).toContain(`SchemaCanvas: ${link}`);

        await page.goto(`http://localhost:${port}/orders`);
        await expect(page.locator('body')).toHaveText('/orders');

        await page.goto(link);
        const dialog = page.getByRole('dialog');
        await dialog
            .getByRole('radio', { name: 'PostgreSQL', exact: true })
            .click();
        await dialog.getByRole('button', { name: 'Empty diagram' }).click();
        await expect(page).toHaveURL(/\/schemadesign\/diagrams\/.+/);
        await expect
            .poll(() => readdir(file('schemadesign')).catch(() => []))
            .toHaveLength(1);
    } finally {
        process.kill(-running.pid!);
    }
    expect(JSON.parse(await readFile(file('package.json'), 'utf8'))).toEqual({
        scripts: { dev: 'schemacanvas run node server.js' },
        devDependencies: { '@mantra-gor/schemacanvas': '*' },
    });
});
